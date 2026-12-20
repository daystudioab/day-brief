/* DAY Brief. One box, an agent that asks follow-up questions, a brief that builds up. No dependencies. */
(function () {
	'use strict';

	var MIN_FIRST = 8;
	var MAX_REPLY = 600;
	var TOKEN_MIN_AGE = 2200; // The server rejects tokens younger than two seconds.
	var ROTATE_MS = 3400;

	var TEXTS = {
		en: {
			first_label: 'Describe your project',
			answer_label: 'Your answer',
			answer_ph: 'Type your answer',
			go: 'Send',
			thinking: 'Thinking',
			brief: 'Your brief so far',
			brief_ready: 'Your brief',
			project: 'Project',
			goal: 'Goal',
			scope: 'Scope',
			timeline: 'Timeline',
			budget: 'Budget',
			skip: 'Send it as it is',
			name: 'Name',
			email: 'Email',
			send: 'Send brief',
			sending: 'Sending',
			reply: 'We reply within one business day.',
			done: 'Thanks. We have your brief and will be in touch.',
			no_ai: 'Thanks. Leave your name and email and we will get back to you.',
			ai_note: 'An AI agent asks the questions. Your name and email are never sent to it.',
			err_short: 'Write a few words about the project first.',
			err_contact: 'Add your name and a valid email.',
			err_limit: 'That was a lot of questions. You can send what you have, or try again in a while.',
			err_generic: 'The agent did not answer. Try again, or send what you have.',
			err_send: 'Something went wrong. Please email us instead.'
		},
		sv: {
			first_label: 'Beskriv ditt projekt',
			answer_label: 'Ditt svar',
			answer_ph: 'Skriv ditt svar',
			go: 'Skicka',
			thinking: 'Tänker',
			brief: 'Din brief hittills',
			brief_ready: 'Din brief',
			project: 'Projekt',
			goal: 'Mål',
			scope: 'Omfattning',
			timeline: 'Tidsplan',
			budget: 'Budget',
			skip: 'Skicka som den är',
			name: 'Namn',
			email: 'E-post',
			send: 'Skicka briefen',
			sending: 'Skickar',
			reply: 'Vi svarar inom en arbetsdag.',
			done: 'Tack. Vi har din brief och hör av oss.',
			no_ai: 'Tack. Lämna namn och e-post, så hör vi av oss.',
			ai_note: 'En AI-agent ställer frågorna. Ditt namn och din e-post skickas aldrig till den.',
			err_short: 'Skriv några ord om projektet först.',
			err_contact: 'Fyll i namn och en giltig e-postadress.',
			err_limit: 'Det blev många frågor. Skicka det du har, eller försök igen om en stund.',
			err_generic: 'Agenten svarade inte. Försök igen, eller skicka det du har.',
			err_send: 'Något gick fel. Mejla oss gärna i stället.'
		}
	};

	function el(tag, className, text) {
		var node = document.createElement(tag);
		if (className) {
			node.className = className;
		}
		if (text !== undefined) {
			node.textContent = text;
		}
		return node;
	}

	function init(root) {
		if (root.dbrReady) {
			return;
		}
		var config;
		try {
			config = JSON.parse(root.getAttribute('data-dbr'));
		} catch (e) {
			return;
		}
		root.dbrReady = true;

		var $ = function (selector) {
			return root.querySelector(selector);
		};
		var log = $('.dbr__log');
		var question = $('.dbr__q');
		var chips = $('.dbr__chips');
		var ask = $('.dbr__ask');
		var input = $('.dbr__input');
		var ph = $('.dbr__ph');
		var go = $('.dbr__go');
		var status = $('.dbr__status');
		var briefBox = $('.dbr__brief');
		var briefTitle = $('.dbr__brief-title');
		var rows = $('.dbr__rows');
		var contact = $('.dbr__contact');
		var sendBtn = $('.dbr__send');
		var done = $('.dbr__done');
		var aiNote = $('.dbr__ai-note');

		var pageLang = (document.documentElement.getAttribute('lang') || '').toLowerCase().indexOf('sv') === 0 ? 'sv' : 'en';
		var lang = config.lang === 'sv' || config.lang === 'en' ? config.lang : pageLang;
		var t = TEXTS[lang];

		var messages = [];
		var brief = null;
		var finished = false;
		var busy = false;
		var picked = [];
		var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

		/* ---------------------------------------------------------------- */
		/* Texts and language                                               */
		/* ---------------------------------------------------------------- */

		var skipBtn = el('button', 'dbr__text-btn dbr__skip');
		skipBtn.type = 'button';
		briefBox.appendChild(skipBtn);

		function applyTexts() {
			t = TEXTS[lang];
			Array.prototype.forEach.call(root.querySelectorAll('[data-t]'), function (node) {
				node.textContent = t[node.getAttribute('data-t')];
			});
			input.setAttribute('aria-label', messages.length ? t.answer_label : t.first_label);
			go.setAttribute('aria-label', t.go);
			skipBtn.textContent = t.skip;
			briefTitle.textContent = finished ? t.brief_ready : t.brief;
			done.textContent = t.done;
			aiNote.hidden = !config.ai;
			if (brief) {
				renderBrief();
			}
			if (messages.length) {
				showPlaceholder(t.answer_ph);
			}
		}

		function say(message, isError) {
			status.textContent = message || '';
			status.classList.toggle('is-error', !!isError);
		}

		/* ---------------------------------------------------------------- */
		/* The box: growing input and a rotating placeholder                */
		/* ---------------------------------------------------------------- */

		function grow() {
			input.style.height = 'auto';
			input.style.height = input.scrollHeight + 'px';
		}

		var phIndex = 0;
		var phTimer = null;

		function showPlaceholder(text) {
			ph.textContent = text;
		}

		function syncPlaceholder() {
			var empty = input.value.length === 0;
			ph.classList.toggle('is-hidden', !empty);
			ask.classList.toggle('has-text', !empty);
		}

		function rotate() {
			var list = (config.ph && config.ph[lang]) || [];
			if (messages.length || list.length < 2 || input.value.length) {
				return;
			}
			phIndex = (phIndex + 1) % list.length;
			if (reduce) {
				showPlaceholder(list[phIndex]);
				return;
			}
			ph.classList.add('is-out');
			setTimeout(function () {
				if (!messages.length) {
					showPlaceholder(list[phIndex]);
				}
				ph.classList.remove('is-out');
			}, 260);
		}

		function startRotation() {
			var list = (config.ph && config.ph[lang]) || [];
			showPlaceholder(list[0] || t.first_label);
			phTimer = setInterval(rotate, ROTATE_MS);
		}

		input.addEventListener('input', function () {
			grow();
			syncPlaceholder();
			if (input.value.trim().length) {
				say('');
				input.removeAttribute('aria-invalid');
			}
		});
		input.addEventListener('keydown', function (event) {
			if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
				event.preventDefault();
				submitAnswer();
			}
		});
		window.addEventListener('resize', grow);

		/* ---------------------------------------------------------------- */
		/* Server                                                           */
		/* ---------------------------------------------------------------- */

		var token = null;
		var tokenAt = 0;
		var tokenPromise = null;

		function getToken() {
			if (token && Date.now() - tokenAt < 2.5 * 60 * 60 * 1000) {
				return Promise.resolve(token);
			}
			if (!tokenPromise) {
				tokenPromise = fetch(config.rest + 'token', { credentials: 'omit', cache: 'no-store' })
					.then(function (res) {
						return res.json();
					})
					.then(function (data) {
						token = data.token;
						tokenAt = Date.now();
						tokenPromise = null;
						return token;
					})
					.catch(function (err) {
						tokenPromise = null;
						throw err;
					});
			}
			return tokenPromise;
		}

		/* Fetch the token as soon as the visitor shows intent, so it is old enough on submit. */
		root.addEventListener(
			'focusin',
			function () {
				getToken().catch(function () {});
			},
			{ once: true }
		);

		function post(path, body) {
			return getToken()
				.then(function (value) {
					var wait = TOKEN_MIN_AGE - (Date.now() - tokenAt);
					return new Promise(function (resolve) {
						setTimeout(function () {
							resolve(value);
						}, Math.max(0, wait));
					});
				})
				.then(function (value) {
					body.token = value;
					body.website = contact.elements.website ? contact.elements.website.value : '';
					return fetch(config.rest + path, {
						method: 'POST',
						credentials: 'omit',
						headers: { 'Content-Type': 'application/json' },
						body: JSON.stringify(body)
					});
				})
				.then(function (res) {
					return res
						.json()
						.catch(function () {
							return {};
						})
						.then(function (data) {
							return { ok: res.ok, status: res.status, data: data };
						});
				});
		}

		/* ---------------------------------------------------------------- */
		/* Conversation                                                     */
		/* ---------------------------------------------------------------- */

		function setBusy(on) {
			busy = on;
			root.classList.toggle('is-thinking', on);
			input.disabled = on;
			go.disabled = on;
			Array.prototype.forEach.call(chips.querySelectorAll('button'), function (button) {
				button.disabled = on;
			});
			if (on) {
				say(t.thinking);
				status.classList.add('is-thinking');
			} else {
				status.classList.remove('is-thinking');
				if (status.textContent === t.thinking) {
					say('');
				}
			}
		}

		function addToLog(asked, answered) {
			var item = el('div', 'dbr__turn');
			if (asked) {
				item.appendChild(el('p', 'dbr__turn-q', asked));
			}
			item.appendChild(el('p', 'dbr__turn-a', answered));
			log.appendChild(item);
			log.hidden = false;
		}

		function showQuestion(text) {
			question.textContent = text;
			question.hidden = !text;
			if (text && !reduce) {
				question.classList.remove('is-in');
				void question.offsetWidth;
				question.classList.add('is-in');
			}
		}

		function showChips(list, multi) {
			chips.textContent = '';
			picked = [];
			(list || []).forEach(function (label) {
				var chip = el('button', 'dbr__chip', label);
				chip.type = 'button';
				if (multi) {
					chip.setAttribute('aria-pressed', 'false');
				}
				chip.addEventListener('click', function (event) {
					if (busy) {
						return;
					}
					if (!multi) {
						input.value = label;
						submitAnswer();
						return;
					}
					var at = picked.indexOf(label);
					if (at === -1) {
						picked.push(label);
					} else {
						picked.splice(at, 1);
					}
					chip.setAttribute('aria-pressed', at === -1 ? 'true' : 'false');
					input.value = picked.join(', ');
					grow();
					syncPlaceholder();
					/* After a mouse or touch pick, Enter should send. Keyboard users stay on the options. */
					if (event.detail > 0) {
						input.focus();
					}
				});
				chips.appendChild(chip);
			});
			chips.hidden = !chips.children.length;
		}

		function renderBrief() {
			rows.textContent = '';
			var add = function (label, value) {
				if (!value || (Array.isArray(value) && !value.length)) {
					return;
				}
				rows.appendChild(el('dt', 'dbr__dt', label));
				var dd = el('dd', 'dbr__dd');
				if (Array.isArray(value)) {
					var list = el('ul', 'dbr__list');
					value.forEach(function (item) {
						list.appendChild(el('li', '', item));
					});
					dd.appendChild(list);
				} else {
					dd.textContent = value;
				}
				rows.appendChild(dd);
			};
			add(t.project, (brief.project_types || []).join(', '));
			add(t.goal, brief.goal);
			add(t.scope, brief.scope || []);
			add(t.timeline, brief.timeline);
			add(t.budget, brief.budget);
			briefTitle.textContent = finished ? t.brief_ready : t.brief;
			briefBox.hidden = !rows.children.length;
			skipBtn.hidden = finished || !contact.hidden;
		}

		function openContact(focus) {
			contact.hidden = false;
			skipBtn.hidden = true;
			if (focus) {
				contact.elements.name.focus();
			}
		}

		function finish(message) {
			finished = true;
			showQuestion(message);
			showChips([], false);
			ask.hidden = true;
			if (brief) {
				renderBrief();
			}
			openContact(true);
		}

		function submitAnswer() {
			if (busy || finished) {
				return;
			}
			var text = input.value.trim().slice(0, messages.length ? MAX_REPLY : 1500);
			if (text.length < (messages.length ? 1 : MIN_FIRST)) {
				if (!messages.length) {
					say(t.err_short, true);
					input.setAttribute('aria-invalid', 'true');
				}
				input.focus();
				return;
			}

			var asked = question.hidden ? '' : question.textContent;
			var first = !messages.length;
			messages.push({ role: 'user', text: text });
			if (first) {
				clearInterval(phTimer);
				input.setAttribute('maxlength', String(MAX_REPLY));
			}
			addToLog(asked, text);
			input.value = '';
			grow();
			showPlaceholder(t.answer_ph);
			syncPlaceholder();
			input.setAttribute('aria-label', t.answer_label);
			say('');

			if (!config.ai) {
				finish(t.no_ai);
				return;
			}

			showChips([], false);
			setBusy(true);
			post('turn', { messages: messages })
				.then(function (res) {
					setBusy(false);
					if (!res.ok || !res.data.step) {
						throw res;
					}
					var step = res.data.step;
					messages.push({ role: 'assistant', text: step.message });
					brief = step.brief;
					if (step.lang !== lang) {
						lang = step.lang;
						applyTexts();
					}
					if (step.done) {
						finish(step.message);
						return;
					}
					showQuestion(step.message);
					showChips(step.suggestions, step.multi);
					renderBrief();
					input.focus();
				})
				.catch(function (res) {
					setBusy(false);
					/* Take the unanswered message back, so the visitor can retry it. */
					messages.pop();
					if (log.lastChild) {
						log.removeChild(log.lastChild);
						log.hidden = !log.children.length;
					}
					input.value = text;
					grow();
					syncPlaceholder();
					say(res && res.status === 429 ? t.err_limit : t.err_generic, true);
					if (messages.length) {
						openContact(false);
					}
				});
		}

		ask.addEventListener('submit', function (event) {
			event.preventDefault();
			submitAnswer();
		});

		skipBtn.addEventListener('click', function () {
			openContact(true);
		});

		/* ---------------------------------------------------------------- */
		/* Send                                                             */
		/* ---------------------------------------------------------------- */

		contact.addEventListener('submit', function (event) {
			event.preventDefault();
			if (busy) {
				return;
			}
			var name = contact.elements.name;
			var email = contact.elements.email;
			var nameOk = name.value.trim().length > 0;
			var emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim());
			name.setAttribute('aria-invalid', nameOk ? 'false' : 'true');
			email.setAttribute('aria-invalid', emailOk ? 'false' : 'true');
			if (!nameOk || !emailOk) {
				say(t.err_contact, true);
				(nameOk ? email : name).focus();
				return;
			}

			/* A half-written answer still belongs in the brief. */
			var sent = messages.slice();
			var pending = input.value.trim();
			if (pending && !finished && sent.length && sent[sent.length - 1].role === 'assistant') {
				sent.push({ role: 'user', text: pending.slice(0, MAX_REPLY) });
			}

			say('');
			busy = true;
			sendBtn.disabled = true;
			sendBtn.classList.add('is-busy');
			sendBtn.textContent = t.sending;
			var fail = function (res) {
				busy = false;
				sendBtn.disabled = false;
				sendBtn.classList.remove('is-busy');
				sendBtn.textContent = t.send;
				say(res && res.status === 429 ? t.err_limit : t.err_send, true);
			};
			post('send', { name: name.value.trim(), email: email.value.trim(), messages: sent, brief: brief, lang: lang })
				.then(function (res) {
					if (!res.ok || !res.data.ok) {
						fail(res);
						return;
					}
					[question, chips, ask, contact, aiNote].forEach(function (node) {
						node.hidden = true;
					});
					skipBtn.hidden = true;
					done.hidden = false;
					done.focus();
				})
				.catch(fail);
		});

		applyTexts();
		startRotation();
		syncPlaceholder();
		grow();
	}

	function boot(scope) {
		Array.prototype.forEach.call((scope || document).querySelectorAll('.dbr[data-dbr]'), init);
	}

	if (document.readyState === 'loading') {
		document.addEventListener('DOMContentLoaded', function () {
			boot();
		});
	} else {
		boot();
	}

	/* Elementor editor: widgets are rendered after load. */
	window.addEventListener('elementor/frontend/init', function () {
		if (window.elementorFrontend && window.elementorFrontend.hooks) {
			window.elementorFrontend.hooks.addAction('frontend/element_ready/day-brief.default', function ($scope) {
				boot($scope && $scope[0] ? $scope[0] : document);
			});
		}
	});
})();
