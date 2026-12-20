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
			multi_hint: 'Choose one or more',
			multi_go: 'Continue',
			go: 'Send',
			thinking: 'Thinking',
			brief: 'Your brief so far',
			brief_ready: 'Your brief',
			project: 'Project',
			goal: 'Goal',
			scope: 'Scope',
			timeline: 'Timeline',
			budget: 'Budget',
			skip: 'Send without more questions',
			ask_name: 'Your name?',
			ask_email: 'Your email?',
			name_ph: 'First and last name',
			email_ph: 'name@company.com',
			err_email: 'That does not look like an email address.',
			thanks: 'Thanks, %s. We have your brief and reply within one business day.',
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
			err_limit: 'Too many requests right now. Try again in a while.',
			err_limit_send: 'Too many requests right now. You can send what you have, or try again in a while.',
			err_generic: 'The agent did not answer. Try again, or send what you have.',
			err_send: 'Something went wrong. Please email us instead.'
		},
		sv: {
			first_label: 'Beskriv ditt projekt',
			answer_label: 'Ditt svar',
			answer_ph: 'Skriv ditt svar',
			multi_hint: 'Välj ett eller flera',
			multi_go: 'Fortsätt',
			go: 'Skicka',
			thinking: 'Tänker',
			brief: 'Din brief hittills',
			brief_ready: 'Din brief',
			project: 'Projekt',
			goal: 'Mål',
			scope: 'Omfattning',
			timeline: 'Tidsplan',
			budget: 'Budget',
			skip: 'Skicka utan fler frågor',
			ask_name: 'Ditt namn?',
			ask_email: 'Din e-post?',
			name_ph: 'För- och efternamn',
			email_ph: 'namn@foretag.se',
			err_email: 'Det ser inte ut som en e-postadress.',
			thanks: 'Tack, %s. Vi har din brief och svarar inom en arbetsdag.',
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
			err_limit: 'För många förfrågningar just nu. Försök igen om en stund.',
			err_limit_send: 'För många förfrågningar just nu. Skicka det du har, eller försök igen om en stund.',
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
		var frame = $('.dbr__frame');
		var scroller = $('.dbr__scroll');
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

		var skipBtn = $('.dbr__skip');
		var narrow = window.matchMedia ? window.matchMedia('(max-width: 767px)') : { matches: false };

		/* ---------------------------------------------------------------- */
		/* The frame: keep the newest part in view, fade what leaves        */
		/* ---------------------------------------------------------------- */

		var settle = null;

		function markScrolled() {
			scroller.classList.toggle('is-scrolled', scroller.scrollTop > 4);
		}

		function stick(instant) {
			var top = scroller.scrollHeight - scroller.clientHeight;
			if (top <= 0) {
				markScrolled();
				return;
			}
			if (instant || reduce || !scroller.scrollTo) {
				scroller.scrollTop = top;
			} else {
				scroller.scrollTo({ top: top, behavior: 'smooth' });
				/* Content that arrives during the glide would leave it short of the end. */
				clearTimeout(settle);
				settle = setTimeout(function () {
					scroller.scrollTop = scroller.scrollHeight - scroller.clientHeight;
					markScrolled();
				}, 450);
			}
			markScrolled();
		}

		scroller.addEventListener('scroll', markScrolled, { passive: true });

		/* Wide screens: the brief is a column in the frame. Narrow: it joins the conversation at the end. */
		function placeBrief() {
			if (narrow.matches) {
				briefBox.classList.add('is-inline');
				scroller.insertBefore(briefBox, contact);
			} else {
				briefBox.classList.remove('is-inline');
				frame.appendChild(briefBox);
			}
			if (brief) {
				renderBrief();
			}
		}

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
			aiNote.hidden = true;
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
			if (message && messages.length) {
				stick();
			}
		}

		/* ---------------------------------------------------------------- */
		/* The box: growing input and a rotating placeholder                */
		/* ---------------------------------------------------------------- */

		function grow() {
			input.style.height = 'auto';
			input.style.height = input.scrollHeight + 'px';
			if (messages.length) {
				stick(true);
			}
		}

		var phIndex = 0;
		var phTimer = null;

		/* The rotating texts: every other one in each language, or only the current language. */
		function phList() {
			var all = config.ph || {};
			var own = all[lang] || [];
			if (!config.mix) {
				return own;
			}
			var other = all[lang === 'sv' ? 'en' : 'sv'] || [];
			var list = [];
			for (var i = 0; i < Math.max(own.length, other.length); i++) {
				if (own[i]) {
					list.push(own[i]);
				}
				if (other[i]) {
					list.push(other[i]);
				}
			}
			return list;
		}

		function showPlaceholder(text) {
			ph.textContent = text;
		}

		function syncPlaceholder() {
			var empty = input.value.length === 0;
			ph.classList.toggle('is-hidden', !empty);
			ask.classList.toggle('has-text', !empty);
		}

		function rotate() {
			var list = phList();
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
			var list = phList();
			showPlaceholder(list[0] || t.first_label);
			phTimer = setInterval(rotate, ROTATE_MS);
		}

		/* Starts one row high and grows downwards when the visitor begins to write. Stays open after that. */
		var frame = $('.dbr__frame');
		function fitClosed() {
			if (!root.classList.contains('is-compact') || root.classList.contains('is-open')) {
				frame.style.height = '';
				return;
			}
			var top = ask.getBoundingClientRect().top - frame.getBoundingClientRect().top;
			frame.style.height = Math.round(2 * top + ask.offsetHeight) + 'px';
		}
		function openUp() {
			if (root.classList.contains('is-open')) {
				return;
			}
			root.classList.add('is-open');
			frame.style.height = '';
		}
		window.addEventListener('resize', fitClosed);
		window.addEventListener('load', fitClosed);
		if (document.fonts && document.fonts.ready) {
			document.fonts.ready.then(fitClosed);
		}

		input.addEventListener('input', function () {
			if (input.value.length) {
				openUp();
			}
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
				tokenPromise = fetch(config.rest + 'token', { credentials: 'same-origin', cache: 'no-store' })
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

		/* Fetch the token when the box comes into view, so it is old enough by the first message and nothing has to wait. */
		function warmToken() {
			getToken().catch(function () {});
		}
		if ('IntersectionObserver' in window) {
			var watcher = new IntersectionObserver(function (entries) {
				if (entries[0].isIntersecting) {
					watcher.disconnect();
					warmToken();
				}
			});
			watcher.observe(root);
		} else {
			warmToken();
		}
		root.addEventListener('focusin', warmToken, { once: true });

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
						credentials: 'same-origin',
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

		/**
		 * Ask for the agent's next step. The server streams it: the question arrives
		 * word by word (onText), then the whole step. Without streaming it is plain JSON.
		 */
		function askAgent(onText) {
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
					return fetch(config.rest + 'turn', {
						method: 'POST',
						credentials: 'same-origin',
						headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream, application/json' },
						body: JSON.stringify({
							messages: messages,
							token: value,
							website: contact.elements.website ? contact.elements.website.value : '',
							stream: true
						})
					});
				})
				.then(function (res) {
					var type = res.headers.get('Content-Type') || '';
					if (type.indexOf('text/event-stream') === -1 || !res.body || !res.body.getReader) {
						return res
							.text()
							.then(function (body) {
								/* A server that buffered the stream still delivers it, all at once. */
								if (type.indexOf('text/event-stream') !== -1) {
									var step = null;
									readEvents(body + '\n\n', function (name, data) {
										if (name === 'step') {
											step = data.step;
										}
									});
									return { ok: !!step, status: res.status, data: { step: step } };
								}
								var data = {};
								try {
									data = JSON.parse(body);
								} catch (e) {}
								return { ok: res.ok, status: res.status, data: data };
							});
					}
					var reader = res.body.getReader();
					var decoder = new TextDecoder();
					var buffer = '';
					var step = null;
					var pump = function () {
						return reader.read().then(function (part) {
							buffer += decoder.decode(part.value || new Uint8Array(), { stream: !part.done });
							if (part.done) {
								buffer += '\n\n';
							}
							buffer = readEvents(buffer, function (name, data) {
								if (name === 'message') {
									onText(data.text);
								} else if (name === 'step') {
									step = data.step;
								}
							});
							if (part.done) {
								return { ok: !!step, status: res.status, data: { step: step } };
							}
							return pump();
						});
					};
					return pump();
				});
		}

		/* Split complete server-sent events off the front of a buffer; returns what is left. */
		function readEvents(buffer, handle) {
			var end;
			while ((end = buffer.indexOf('\n\n')) !== -1) {
				var block = buffer.slice(0, end);
				buffer = buffer.slice(end + 2);
				var name = '';
				var data = '';
				block.split('\n').forEach(function (line) {
					if (line.indexOf('event:') === 0) {
						name = line.slice(6).trim();
					} else if (line.indexOf('data:') === 0) {
						data += line.slice(5).trim();
					}
				});
				if (name && data) {
					try {
						handle(name, JSON.parse(data));
					} catch (e) {}
				}
			}
			return buffer;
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

		/* Earlier questions and answers are not shown. The brief beside the box is the record of what was said. */
		function addToLog() {}

		/* The question while it is still arriving: no animation restarts, the frame follows along. */
		function streamQuestion(text) {
			if (question.hidden) {
				showQuestion(text);
			} else {
				question.textContent = text;
			}
			stick(true);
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
					/* Several picks are allowed: nothing is sent until the visitor says so. */
					go.hidden = !picked.length;
					hint.hidden = !!picked.length;
				});
				chips.appendChild(chip);
			});
			var hint = el('span', 'dbr__note dbr__multi', t.multi_hint);
			var go = el('button', 'dbr__chip dbr__next', t.multi_go + ' \u2192');
			go.type = 'button';
			go.hidden = true;
			go.addEventListener('click', function () {
				if (!busy && picked.length) {
					submitAnswer();
				}
			});
			if (multi && chips.children.length) {
				chips.appendChild(hint);
				chips.appendChild(go);
			}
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
			/* Project types are stored by their English names; a Swedish visitor sees the Swedish ones. */
			var names = (brief.project_types || []).map(function (name) {
				return lang === 'sv' && config.sv && config.sv[name] ? config.sv[name] : name;
			});
			add(t.project, names.join(', '));
			add(t.goal, brief.goal);
			add(t.scope, brief.scope || []);
			add(t.timeline, brief.timeline);
			add(t.budget, brief.budget);
			briefTitle.textContent = finished ? t.brief_ready : t.brief;
			var sending = finished;
			briefBox.hidden = !rows.children.length || (narrow.matches && !sending);
		}

		/* The last two questions, name and email, are asked in the same box. They never go to the agent. */
		var stage = '';
		var person = { name: '', email: '' };

		function askContact(which) {
			stage = which;
			finished = true;
			skipBtn.hidden = true;
			showChips([], false);
			showQuestion(which === 'name' ? t.ask_name : t.ask_email);
			ask.hidden = false;
			input.value = '';
			input.setAttribute('maxlength', which === 'name' ? '120' : '190');
			input.setAttribute('autocomplete', which);
			input.setAttribute('inputmode', which === 'email' ? 'email' : 'text');
			input.setAttribute('autocapitalize', which === 'email' ? 'none' : 'words');
			input.setAttribute('aria-label', which === 'name' ? t.ask_name : t.ask_email);
			input.setAttribute('aria-invalid', 'false');
			showPlaceholder(which === 'name' ? t.name_ph : t.email_ph);
			grow();
			syncPlaceholder();
			say('');
			if (brief) {
				renderBrief();
			}
			input.focus({ preventScroll: true });
			stick();
		}

		function finish() {
			askContact('name');
		}

		function sendBrief() {
			say('');
			setBusy(true);
			post('send', { name: person.name, email: person.email, messages: messages.slice(), brief: brief, lang: lang })
				.then(function (res) {
					setBusy(false);
					if (!res.ok || !res.data.ok) {
						throw res;
					}
					stage = 'sent';
					question.textContent = t.thanks.replace('%s', person.name.split(/\s+/)[0]);
					[chips, ask, aiNote].forEach(function (node) {
						node.hidden = true;
					});
					/* The confirmation is the first thing in the box: show it, with the brief below. */
					scroller.scrollTop = 0;
					markScrolled();
				})
				.catch(function (res) {
					setBusy(false);
					input.value = person.email;
					grow();
					syncPlaceholder();
					say(res && res.status === 429 ? t.err_limit : t.err_send, true);
				});
		}

		function submitContact() {
			var text = input.value.trim();
			if (stage === 'name') {
				if (!text) {
					input.focus();
					return;
				}
				person.name = text.slice(0, 120);
				askContact('email');
				return;
			}
			if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text)) {
				input.setAttribute('aria-invalid', 'true');
				say(t.err_email, true);
				input.focus();
				return;
			}
			person.email = text.slice(0, 190);
			input.value = '';
			grow();
			sendBrief();
		}

		function submitAnswer() {
			if (busy || stage === 'sent') {
				return;
			}
			if (stage) {
				submitContact();
				return;
			}
			openUp();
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
				finish();
				return;
			}

			showChips([], false);
			showQuestion('');
			setBusy(true);
			stick();
			askAgent(streamQuestion)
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
						renderBrief();
						finish();
						return;
					}
					if (question.hidden) {
						showQuestion(step.message);
					} else {
						question.textContent = step.message;
					}
					showChips(step.suggestions, step.multi);
					renderBrief();
					input.focus({ preventScroll: true });
					stick();
				})
				.catch(function (res) {
					setBusy(false);
					/* Take the unanswered message back, so the visitor can retry it. */
					messages.pop();
					if (log.lastChild) {
						log.removeChild(log.lastChild);
						log.hidden = !log.children.length;
					}
					showQuestion(asked);
					input.value = text;
					grow();
					syncPlaceholder();
					say(res && res.status === 429 ? (messages.length ? t.err_limit_send : t.err_limit) : t.err_generic, true);
					/* If the agent is down, the visitor can still leave what they have written. */
					skipBtn.hidden = !messages.length;
					stick();
				});
		}

		ask.addEventListener('submit', function (event) {
			event.preventDefault();
			submitAnswer();
		});

		skipBtn.addEventListener('click', function () {
			var pending = input.value.trim();
			if (pending && messages.length && messages[messages.length - 1].role === 'assistant') {
				messages.push({ role: 'user', text: pending.slice(0, MAX_REPLY) });
			}
			askContact('name');
		});

		/* ---------------------------------------------------------------- */
		/* Send                                                             */
		/* ---------------------------------------------------------------- */

		if (narrow.addEventListener) {
			narrow.addEventListener('change', placeBrief);
		}
		placeBrief();
		applyTexts();
		startRotation();
		syncPlaceholder();
		grow();
		fitClosed();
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
