/* DAY Brief. One box, an agent that asks follow-up questions, a brief that builds up. No dependencies. */
(function () {
	'use strict';

	var MIN_FIRST = 2;
	var MAX_REPLY = 600;
	var TOKEN_MIN_AGE = 2200; // The server rejects tokens younger than two seconds.
	var ROTATE_MS = 3400;
	var UNSURE = /^\s*(vet (inte|ej)|inte s[äa]ker|os[äa]ker|ingen aning|not sure|unsure|(i )?don'?t know|no idea)/i;
	/* A plain no: in a list for several picks it needs no Continue. */
	var NONE = /^\s*(nej|no|inget|ingen|inga|none|nothing|neither|not (needed|necessary|now|relevant)|no need|beh[öo]vs (inte|ej)|beh[öo]ver (inte|ej)|inte (n[öo]dv[äa]ndigt|aktuellt|nu))(?![a-zåäö])/i;
	var TYPE_MS = 46;   // Per letter when writing a prompt.
	var ERASE_MS = 20;  // Per letter when erasing it.
	var ENTER_MS = 1250; // The sweep and the arrow, before the typing starts.
	var LEAVE_MS = 700; // The surface leaves before the thanks is typed.
	var SAY_MS = 21; // Per letter in the thanks and the brief.
	var END_MS = 2000; // The finished text is left to read.
	var GONE_MS = 550; // It fades out.
	var SETTLE_MS = 1150; // The blocks around glide into place.
	var BYE_MS = 3200; // The goodbye stands before the box starts over.
	var HOLD_MS = 2200; // How long a finished prompt stands.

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
			ask_phone: 'Your phone number?',
			phone_ph: '+46 70 123 45 67',
			err_phone: 'That does not look like a phone number.',
			thanks_call: 'Thanks, %s. We will call you within one business day.',
			name_ph: 'Name',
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
			err_short: 'Write a word or two first.',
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
			ask_phone: 'Ditt telefonnummer?',
			phone_ph: '070-123 45 67',
			err_phone: 'Det ser inte ut som ett telefonnummer.',
			thanks_call: 'Tack, %s. Vi ringer dig inom en arbetsdag.',
			name_ph: 'Namn',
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
			err_short: 'Skriv ett par ord först.',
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
		var fallback = root.querySelector('.dbr__fallback');
		if (fallback) {
			fallback.hidden = true;
			root.querySelector('.dbr__frame').hidden = false;
		}

		var $ = function (selector) {
			return root.querySelector(selector);
		};
		var frame = $('.dbr__frame');
		var sum = $('.dbr__sum');
		/* A page cached before 0.4.35 has the older markup: put it right instead of failing. */
		if (!sum) {
			sum = document.createElement('p');
			sum.className = 'dbr__sum';
			sum.hidden = true;
			sum.setAttribute('aria-live', 'polite');
			frame.parentNode.insertBefore(sum, frame.nextSibling);
			$('.dbr__ask').parentNode.insertBefore($('.dbr__chips'), $('.dbr__ask').nextSibling);
		}
		var scroller = $('.dbr__scroll');
		var log = $('.dbr__log');
		var question = $('.dbr__q');
		var chips = $('.dbr__chips');
		var ask = $('.dbr__ask');
		var input = $('.dbr__input');
		var ph = $('.dbr__ph');
		var go = $('.dbr__go');
		var status = $('.dbr__status');
		var contact = $('.dbr__contact');
		var sendBtn = $('.dbr__send');
		var done = $('.dbr__done');
		var aiNote = $('.dbr__ai-note');

		var pageLang = (document.documentElement.getAttribute('lang') || '').toLowerCase().indexOf('sv') === 0 ? 'sv' : 'en';
		var lang = config.lang === 'sv' || config.lang === 'en' ? config.lang : pageLang;
		var firstLang = lang;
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

		function markScrolled() {}

		/* The frame is as tall as its content needs, and only ever grows: no scrolling inside it. */
		var tall = 0;
		function lowest(box) {
			var low = 0;
			Array.prototype.forEach.call(box.children, function (node) {
				if (node.hidden || !node.offsetParent || node.classList.contains('is-thinking')) {
					return;
				}
				low = Math.max(low, node.getBoundingClientRect().bottom);
			});
			return low;
		}
		function fit() {
			var top = frame.getBoundingClientRect().top;
			var pad = parseFloat(getComputedStyle(scroller).paddingTop) || 0;
			var low = lowest(scroller);
			if (!low) {
				return;
			}
			tall = Math.max(tall, Math.ceil(low - top + pad + 1));
			frame.style.height = tall + 'px';
		}
		function stick() {
			fit();
			bringIntoView();
		}
		/* The whole box in view while it is in use: a calm scroll, only as far as needed, and never past its top. */
		function bringIntoView() {
			if (!messages.length || stage === 'sent' || !root.contains(document.activeElement) && !busy) {
				return;
			}
			var view = window.visualViewport ? window.visualViewport.height : window.innerHeight;
			var top = frame.getBoundingClientRect().top;
			var by = Math.min(top + tall + 24 - view, top - 24);
			if (by > 4) {
				window.scrollBy({ top: by, behavior: reduce ? 'auto' : 'smooth' });
			}
		}
		/* Room for a question, its options and the answer field, so the frame opens once instead of in steps. */
		function reserve() {
			var size = parseFloat(getComputedStyle(root).fontSize) || 21;
			var pad = parseFloat(getComputedStyle(scroller).paddingTop) || 0;
			tall = Math.max(tall, Math.ceil(2 * pad + (narrow.matches ? 6.2 * size + 88 : 2.6 * size + 80)));
			fit();
		}
		var fitSoon = 0;
		function refit() {
			cancelAnimationFrame(fitSoon);
			fitSoon = requestAnimationFrame(fit);
		}
		if (window.MutationObserver) {
			new MutationObserver(refit).observe(root, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['hidden', 'class'] });
		}
		window.addEventListener('resize', function () {
			tall = 0;
			refit();
		});
		window.addEventListener('load', refit);
		if (document.fonts && document.fonts.ready) {
			document.fonts.ready.then(refit);
		}


		function applyTexts() {
			t = TEXTS[lang];
			Array.prototype.forEach.call(root.querySelectorAll('[data-t]'), function (node) {
				node.textContent = t[node.getAttribute('data-t')];
			});
			input.setAttribute('aria-label', messages.length ? t.answer_label : t.first_label);
			go.setAttribute('aria-label', t.go);
			skipBtn.textContent = t.skip;
			done.textContent = t.done;
			aiNote.hidden = true;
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
			fit();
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

		/* Any other placeholder (an answer prompt, the name hint) is plain text and ends the typing. */
		function showPlaceholder(text) {
			stopTyping();
			ph.textContent = text;
		}

		function syncPlaceholder() {
			var empty = input.value.length === 0;
			ph.classList.toggle('is-hidden', !empty);
			ask.classList.toggle('has-text', !empty);
		}

		/*
		 * The start state types its prompts like a typewriter, with a cursor after the last letter:
		 * write, hold, erase, next. It runs only while the box is untouched; a click shows the
		 * whole line and hands over to the browser's own cursor.
		 */
		var typing = false;

		function atStart() {
			return !messages.length && !stage && !busy && input.value.length === 0;
		}

		function stopTyping() {
			typing = false;
			clearTimeout(phTimer);
			ph.classList.remove('is-typing', 'is-writing');
		}

		function typeNext(phase, pos) {
			var list = phList();
			var text = list[phIndex % (list.length || 1)] || t.first_label;
			if (!typing || !atStart()) {
				return;
			}
			if (phase === 'write') {
				ph.classList.add('is-writing');
				ph.textContent = text.slice(0, pos);
				if (pos < text.length) {
					phTimer = setTimeout(function () {
						typeNext('write', pos + 1);
					}, TYPE_MS + Math.random() * TYPE_MS * 0.8);
					return;
				}
				ph.classList.remove('is-writing');
				if (list.length < 2) {
					return; // One prompt: it stays, with the cursor blinking after it.
				}
				phTimer = setTimeout(function () {
					typeNext('erase', text.length);
				}, HOLD_MS);
				return;
			}
			ph.classList.add('is-writing');
			ph.textContent = text.slice(0, pos);
			if (pos > 0) {
				phTimer = setTimeout(function () {
					typeNext('erase', pos - 1);
				}, ERASE_MS);
				return;
			}
			phIndex = (phIndex + 1) % list.length;
			phTimer = setTimeout(function () {
				typeNext('write', 1);
			}, 380);
		}

		function startRotation() {
			var list = phList();
			clearTimeout(phTimer);
			if (reduce) {
				// No motion: the whole line, changed now and then.
				ph.textContent = list[phIndex % (list.length || 1)] || t.first_label;
				ph.classList.add('is-typing');
				if (list.length > 1) {
					phTimer = setTimeout(function () {
						if (atStart() && document.activeElement !== input) {
							phIndex = (phIndex + 1) % list.length;
						}
						if (atStart()) {
							startRotation();
						}
					}, ROTATE_MS);
				}
				return;
			}
			typing = true;
			ph.classList.add('is-typing');
			typeNext('write', 1);
		}

		/*
		 * The entrance, once, when the box scrolls into view: the surface sweeps in from left to right,
		 * the arrow follows, then the typing starts. A visitor who clicks early gets the finished box.
		 */
		var entrance = null;

		function endEntrance() {
			if (!entrance) {
				return;
			}
			if (entrance.watcher) {
				entrance.watcher.disconnect();
			}
			clearTimeout(entrance.timer);
			entrance = null;
			root.classList.remove('is-waiting-in', 'is-entering');
		}

		function startEntrance() {
			if (!config.reveal || reduce || !('IntersectionObserver' in window) || document.body.classList.contains('elementor-editor-active') || document.activeElement === input) {
				return false;
			}
			entrance = { watcher: null, timer: null };
			root.classList.add('is-waiting-in');
			entrance.watcher = new IntersectionObserver(function (entries) {
				var entry = entries[entries.length - 1];
				if (!entrance || !(entry.isIntersecting && entry.intersectionRatio >= 0.6)) {
					return;
				}
				entrance.watcher.disconnect();
				root.classList.remove('is-waiting-in');
				root.classList.add('is-entering');
				entrance.timer = setTimeout(function () {
					endEntrance();
					startRotation();
				}, ENTER_MS);
			}, { threshold: [0, 0.6, 1], rootMargin: '0px 0px -8% 0px' });
			entrance.watcher.observe(root); // Not the frame: while clipped it counts as out of view.
			return true;
		}

		/*
		 * Focus: while the box is in use, the rest of the page steps back. Everything beside the box, at
		 * every level up to the body, is dimmed. A click outside, Escape, moving on with the keyboard,
		 * scrolling the box out of view, or sending the brief brings the page back.
		 */
		var dimmed = [];
		var focused = false;
		var restore = null;

		function inView() {
			var box = root.getBoundingClientRect();
			return box.bottom > 0 && box.top < window.innerHeight;
		}

		/* Everything on the page beside the box, at every level up to the body. */
		function around() {
			var out = [];
			for (var node = root; node.parentElement && node !== document.body; node = node.parentElement) {
				Array.prototype.forEach.call(node.parentElement.children, function (other) {
					if (other !== node && other.id !== 'wpadminbar' && !/^(SCRIPT|STYLE|LINK|NOSCRIPT|TEMPLATE)$/.test(other.tagName)) {
						out.push(other);
					}
				});
			}
			return out;
		}

		function setFocus(on) {
			var level = Number(config.dim);
			if (on === focused || (on && (!(level < 100) || stage === 'sent' || !inView() || document.body.classList.contains('elementor-editor-active')))) {
				return;
			}
			focused = on;
			clearTimeout(restore);
			if (on) {
				document.documentElement.style.setProperty('--dbr-dim', String(Math.max(0, level) / 100));
				dimmed.forEach(function (node) {
					node.classList.remove('dbr-dimmable');
				});
				dimmed = around();
				dimmed.forEach(function (node) {
					node.classList.add('dbr-dimmable');
				});
				void root.offsetWidth; // Start from the page as it is.
				dimmed.forEach(function (node) {
					node.classList.add('dbr-dimmed');
				});
				return;
			}
			dimmed.forEach(function (node) {
				node.classList.remove('dbr-dimmed');
			});
			restore = setTimeout(function () {
				dimmed.forEach(function (node) {
					node.classList.remove('dbr-dimmable');
				});
				dimmed = [];
			}, 800);
		}

		document.addEventListener('focusin', function (event) {
			setFocus(root.contains(event.target));
		});
		document.addEventListener('pointerdown', function (event) {
			if (ending) {
				ending(); // A click while it is typed shows all of it at once.
			} else if (!root.contains(event.target)) {
				setFocus(false);
			}
		});
		root.addEventListener('keydown', function (event) {
			if (event.key === 'Escape' && !ending) {
				setFocus(false);
			}
		});
		window.addEventListener('scroll', function () {
			if (focused && !inView()) {
				setFocus(false);
			}
		}, { passive: true });

		root.addEventListener('click', function (event) {
			if (frame.contains(event.target)) {
				setFocus(true);
			}
			if (entrance) {
				input.focus({ preventScroll: true });
			}
		});

		input.addEventListener('focus', function () {
			if (entrance) {
				endEntrance();
				typing = true; // Handled below as if the first line was being typed.
			}
			if (typing) {
				var list = phList();
				stopTyping();
				ph.textContent = list[phIndex % (list.length || 1)] || t.first_label;
			}
		});
		input.addEventListener('blur', function () {
			if (!typing && atStart()) {
				var list = phList();
				phIndex = (phIndex + 1) % (list.length || 1);
				startRotation();
			}
		});

		input.addEventListener('input', function () {
			ask.classList.remove('is-picks');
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
				status.classList.add('is-thinking'); // First, so the word never takes up a line.
				say(t.thinking);
			} else {
				status.classList.remove('is-thinking');
				if (status.textContent === t.thinking) {
					say('');
				}
			}
		}

		/* Earlier questions and answers are not shown. The brief beside the box is the record of what was said. */
		function addToLog() {}

		/*
		 * Between two questions nothing moves. While the agent works, the answered question and its
		 * options stay where they are, dimmed. The next question takes their place in one go, with
		 * the field right under it and empty boxes where its options will be.
		 */
		var shown = { list: [], multi: false };
		var revealed = false;

		function dimOld() {
			question.classList.add('is-old');
		}

		/* The agent's question is shown when it is complete, never word by word: a line that wraps would push the rest down. */
		function reveal(text) {
			if (revealed || !/\?\s*$/.test(text) || text === TEXTS.sv.ask_name || text === TEXTS.en.ask_name) {
				return;
			}
			revealed = true;
			clearField();
			showPlaceholder(''); // It depends on the options, so it comes with them.
			showQuestion(text);
			chips.textContent = '';
			chips.classList.remove('is-in');
			[9, 7, 11].forEach(function (width) {
				var box = el('span', 'dbr__chip dbr__chip--empty', '\u00a0');
				box.style.width = width + 'em';
				box.setAttribute('aria-hidden', 'true');
				chips.appendChild(box);
			});
			chips.hidden = false;
			stick();
		}

		function clearField() {
			ask.classList.remove('is-sent', 'is-picks');
			input.value = '';
			grow();
			syncPlaceholder();
		}

		function showQuestion(text) {
			question.classList.remove('is-old');
			question.textContent = text;
			question.hidden = !text;
			if (text && !reduce) {
				question.classList.remove('is-in');
				void question.offsetWidth;
				question.classList.add('is-in');
			}
		}

		function showChips(list, multi, solo) {
			shown = { list: list || [], multi: !!multi, solo: solo || [] };
			/* In a list for several picks, an option that stands alone rules out the others. */
			var alone = function (label) {
				return UNSURE.test(label) || shown.solo.indexOf(label) !== -1;
			};
			chips.classList.remove('is-in');
			if (!reduce) {
				void chips.offsetWidth;
				chips.classList.add('is-in');
			}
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
						chip.classList.add('is-picked');
						ask.classList.add('is-picks');
						input.value = label;
						submitAnswer();
						return;
					}
					if (!picked.length && (UNSURE.test(label) || NONE.test(label))) {
						chip.classList.add('is-picked');
						ask.classList.add('is-picks');
						input.value = label;
						submitAnswer();
						return;
					}
					var at = picked.indexOf(label);
					if (at === -1) {
						picked = picked.filter(function (other) {
							return !alone(label) && !alone(other);
						});
						picked.push(label);
					} else {
						picked.splice(at, 1);
					}
					Array.prototype.forEach.call(chips.querySelectorAll('[aria-pressed]'), function (other) {
						other.setAttribute('aria-pressed', picked.indexOf(other.textContent) !== -1 ? 'true' : 'false');
					});
					/* What is picked reads as the answer, on one line, so the options below stay put. */
					ask.classList.toggle('is-picks', picked.length > 0);
					input.value = picked.join(', ');
					grow();
					syncPlaceholder();
					/* Several picks are allowed: nothing is sent until the visitor says so. */
					go.classList.toggle('is-off', !picked.length);
				});
				chips.appendChild(chip);
			});
			var go = el('button', 'dbr__chip dbr__next', t.multi_go + ' \u2192');
			go.type = 'button';
			go.classList.add('is-off');
			go.addEventListener('click', function () {
				if (!busy && picked.length) {
					submitAnswer();
				}
			});
			if (multi && chips.children.length) {
				chips.appendChild(go); // Its place is there from the start, so nothing moves when it shows.
			}
			chips.hidden = !chips.children.length;
			if (messages.length) {
				showPlaceholder(shown.multi && shown.list.length ? t.multi_hint : t.answer_ph);
			}
			grow();
			syncPlaceholder();
		}

		/* A first guess at the visitor's language, so the waiting state reads right. The server decides. */
		function guessLang(text) {
			var words = text.toLowerCase().split(/[^a-zåäöé]+/);
			var count = function (list) {
				return words.filter(function (word) {
					return word && (' ' + list + ' ').indexOf(' ' + word + ' ') !== -1;
				}).length;
			};
			var sv = count('och vi jag en ett att som med inte vill ska har det till av ny nytt nya min mitt hemsida sajt webbplats webbutik logga hej kan företag behöver för på är vår vårt våra') + (/[åäö]/i.test(text) ? 2 : 0);
			var en = count('the and we i a an need want with for our my is are to of new website site store shop brand would like have hello hi company business logo can');
			return sv === en ? lang : sv > en ? 'sv' : 'en';
		}

		/*
		 * When everything is sent the brief stands under the box as one text, a receipt: what the visitor
		 * has said is dark, the words between are muted.
		 */
		function briefText() {
			if (!brief) {
				return '';
			}
			if (brief.sentence) {
				return brief.sentence;
			}
			/* No usable text from the agent: the facts, each as its own short sentence. */
			var names = (brief.project_types || []).map(function (name) {
				return lang === 'sv' && config.sv && config.sv[name] ? config.sv[name] : name;
			});
			return [names.join(', '), (brief.scope || []).join(', '), brief.timeline, brief.budget].filter(Boolean).map(function (fact) {
				return '*' + fact.replace(/[*]/g, '').replace(/[.]+$/, '') + '*.';
			}).join(' ');
		}

		/*
		 * The ending. The surface leaves to the right, then the thanks and the brief are typed straight on
		 * the page, at its left edge. The whole text is laid out from the start, unseen, so no line moves
		 * while it is typed. Then it goes, and the page closes the gap and comes back.
		 */
		var ending = null;

		function showReceipt(thanks) {
			var parts = [];
			var line = function (text) {
				var row = el('span', 'dbr__say');
				var strong = false;
				text.split('*').forEach(function (part) {
					if (part) {
						var node = el(strong ? 'b' : 'span');
						parts.push({ node: node, text: part });
						row.appendChild(node);
					}
					strong = !strong;
				});
				return row;
			};
			var told = briefText();
			var shownText = el('span', 'dbr__typed');
			shownText.setAttribute('aria-hidden', 'true');
			shownText.appendChild(line('*' + thanks + '*'));
			if (told) {
				var second = parts.length;
				shownText.appendChild(line(told));
				parts[second].pause = true;
			}
			/* Screen readers get the whole text at once. */
			sum.textContent = '';
			sum.appendChild(el('span', 'dbr__sr', thanks + ' ' + told.replace(/[*]/g, '')));
			sum.appendChild(shownText);

			var caret = el('span', 'dbr__caret');
			var at = 0;
			var pos = 0;
			var paint = function (part, count) {
				part.node.textContent = part.text.slice(0, count);
				if (count < part.text.length) {
					part.node.appendChild(el('span', 'dbr__unseen', part.text.slice(count)));
				}
			};
			var full = false;
			var timer = null;
			/* The whole text stands. It is left to read, then it goes and the page closes the gap. */
			var finishNow = function () {
				if (full) {
					return;
				}
				full = true;
				clearTimeout(timer);
				parts.forEach(function (part) {
					paint(part, part.text.length);
				});
				parts[parts.length - 1].node.appendChild(caret);
				caret.classList.add('is-idle');
				frame.hidden = true;
				sum.hidden = false;
				sum.classList.remove('is-over');
				if (reduce) {
					/* Less motion: the text stays, and nothing moves. */
					caret.parentNode.removeChild(caret);
					ending = null;
					setFocus(false);
					return;
				}
				timer = setTimeout(function () {
					sum.classList.add('is-gone');
					timer = setTimeout(closeGap, GONE_MS);
				}, END_MS);
			};
			var type = function () {
				var part = parts[at];
				if (!part) {
					finishNow();
					return;
				}
				pos++;
				paint(part, pos);
				part.node.insertBefore(caret, part.node.childNodes[1] || null);
				var last = part.text.charAt(pos - 1);
				var wait = SAY_MS + Math.random() * SAY_MS * 0.6;
				if (pos >= part.text.length) {
					at++;
					pos = 0;
					if (parts[at] && parts[at].pause) {
						wait = 520;
					}
				} else if (last === '.' || last === ',') {
					wait += 130;
				}
				timer = setTimeout(type, wait);
			};

			ending = finishNow;
			if (reduce) {
				finishNow();
				return;
			}
			parts.forEach(function (part) {
				paint(part, 0);
			});
			/* Over the box while it leaves, so the height it needs is known before the page moves. */
			root.style.height = root.offsetHeight + 'px';
			sum.hidden = false;
			sum.classList.add('is-over');
			var room = sum.offsetHeight;
			void root.offsetWidth;
			root.classList.add('is-leaving');
			root.style.height = Math.ceil(room) + 'px';
			if (root.getBoundingClientRect().top < 0) {
				root.scrollIntoView({ block: 'center', behavior: 'smooth' });
			}
			timer = setTimeout(function () {
				frame.hidden = true;
				sum.classList.remove('is-over');
				timer = setTimeout(type, 150);
			}, LEAVE_MS);
		}

		/*
		 * The box is done and takes no room any more. Every block around it is measured where it stands
		 * and where it will stand, and glides between the two while the page brightens: the block
		 * right below first, the next just after.
		 */
		function closeGap() {
			var box = root.getBoundingClientRect();
			ending = null;
			if (box.bottom <= 0 || box.top >= window.innerHeight || !root.animate) {
				root.style.display = 'none'; // Out of sight: the browser keeps the reader's place.
				setFocus(false);
				return;
			}
			var movers = [];
			around().forEach(function (node) {
				var below = root.compareDocumentPosition(node) & Node.DOCUMENT_POSITION_FOLLOWING;
				/* A section below lands part by part. */
				var pieces = below && node.children.length > 1 && node.children.length < 7 ? Array.prototype.slice.call(node.children) : [node];
				pieces.forEach(function (piece) {
					movers.push({ node: piece, below: !!below, from: piece.getBoundingClientRect().top });
				});
			});
			var page = document.documentElement;
			page.style.overflowAnchor = 'none';
			root.style.display = 'none';
			void page.offsetHeight;
			var order = 0;
			movers.forEach(function (mover) {
				var to = mover.node.getBoundingClientRect();
				var by = mover.from - to.top;
				if (Math.abs(by) < 1 || (!to.width && !to.height)) {
					return;
				}
				mover.node.animate([{ transform: 'translateY(' + by + 'px)' }, { transform: 'translateY(0)' }], {
					duration: SETTLE_MS,
					delay: mover.below ? Math.min(order++, 5) * 80 : 0,
					easing: 'cubic-bezier(0.45, 0.02, 0.09, 1)',
					fill: 'backwards'
				});
			});
			setFocus(false);
			setTimeout(function () {
				page.style.overflowAnchor = '';
			}, SETTLE_MS + 500);
		}

		/* The last two questions, name and email, are asked in the same box. They never go to the agent. */
		var stage = '';
		var person = { name: '', email: '', phone: '' };
		var wantsCall = false; // They asked to be called: the second question is the phone number.

		function askContact(which) {
			stage = which;
			finished = true;
			skipBtn.hidden = true;
			showChips([], false);
			var kind = {
				name: { ask: t.ask_name, ph: t.name_ph, max: '120', fill: 'name', mode: 'text' },
				email: { ask: t.ask_email, ph: t.email_ph, max: '190', fill: 'email', mode: 'email' },
				phone: { ask: t.ask_phone, ph: t.phone_ph, max: '40', fill: 'tel', mode: 'tel' }
			}[which];
			showQuestion(kind.ask);
			ask.hidden = false;
			input.value = '';
			input.setAttribute('maxlength', kind.max);
			input.setAttribute('autocomplete', kind.fill);
			input.setAttribute('inputmode', kind.mode);
			input.setAttribute('autocapitalize', which === 'name' ? 'words' : 'none');
			input.setAttribute('aria-label', kind.ask);
			input.setAttribute('aria-invalid', 'false');
			showPlaceholder(kind.ph);
			grow();
			syncPlaceholder();
			say('');
			input.focus({ preventScroll: true });
			stick();
		}

		/* Nothing more to ask: a thank you in the box, and after a moment it is new again. */
		function sayGoodbye(text) {
			stage = 'bye';
			showChips([], false);
			showQuestion(text);
			ask.hidden = true;
			say('');
			setTimeout(startOver, BYE_MS);
		}

		function startOver() {
			messages = [];
			brief = null;
			stage = '';
			finished = false;
			wantsCall = false;
			revealed = false;
			shown = { list: [], multi: false };
			lang = firstLang;
			ask.hidden = false;
			showQuestion('');
			clearField();
			input.setAttribute('maxlength', '1500');
			input.removeAttribute('aria-invalid');
			applyTexts();
			setFocus(false);
			tall = 0;
			fit();
			if (document.activeElement !== input) {
				startRotation();
			} else {
				showPlaceholder(phList()[0] || t.first_label);
			}
		}

		function finish() {
			askContact('name');
		}

		function sendBrief() {
			say('');
			setBusy(true);
			post('send', { name: person.name, email: person.email, phone: person.phone, messages: messages.slice(), brief: brief, lang: lang })
				.then(function (res) {
					setBusy(false);
					if (!res.ok || !res.data.ok) {
						throw res;
					}
					stage = 'sent';
					showReceipt((wantsCall ? t.thanks_call : t.thanks).replace('%s', person.name.split(/\s+/)[0].replace(/[*]/g, '')));
				})
				.catch(function (res) {
					setBusy(false);
					input.value = wantsCall ? person.phone : person.email;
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
				askContact(wantsCall ? 'phone' : 'email');
				return;
			}
			if (stage === 'phone') {
				var digits = text.replace(/\D+/g, '').length;
				if (!/^\+?[\d\s().\/-]+$/.test(text) || digits < 7 || digits > 15) {
					input.setAttribute('aria-invalid', 'true');
					say(t.err_phone, true);
					input.focus();
					return;
				}
				person.phone = text.slice(0, 40);
				input.value = '';
				grow();
				sendBrief();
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
			if (busy || stage === 'sent' || stage === 'bye') {
				return;
			}
			if (stage) {
				submitContact();
				return;
			}
			var text = input.value.trim().slice(0, messages.length ? MAX_REPLY : 1500);
			if (text.length < (messages.length ? 1 : MIN_FIRST)) {
				if (!messages.length) {
					/* Too short to tell the language: say it in both. */
					say(config.mix ? TEXTS.sv.err_short + ' ' + TEXTS.en.err_short : t.err_short, true);
					input.setAttribute('aria-invalid', 'true');
				}
				input.focus();
				return;
			}

			var asked = question.hidden ? '' : question.textContent;
			var first = !messages.length;
			messages.push({ role: 'user', text: text });
			if (first) {
				stopTyping();
				input.setAttribute('maxlength', String(MAX_REPLY));
				if (guessLang(text) !== lang) {
					lang = guessLang(text);
					applyTexts();
				}
			}
			addToLog(asked, text);
			showPlaceholder(t.answer_ph);
			input.setAttribute('aria-label', t.answer_label);
			say('');

			if (!config.ai) {
				finish();
				return;
			}

			var before = shown;
			revealed = false;
			input.value = text;
			ask.classList.add('is-sent');
			grow();
			syncPlaceholder();
			dimOld();
			setBusy(true);
			if (first) {
				reserve();
			}
			bringIntoView();
			askAgent(reveal)
				.then(function (res) {
					setBusy(false);
					if (!res.ok || !res.data.step) {
						throw res;
					}
					clearField();
					var step = res.data.step;
					messages.push({ role: 'assistant', text: step.message });
					if (step.end) {
						lang = step.lang;
						applyTexts();
						sayGoodbye(step.message);
						return;
					}
					brief = step.brief || brief;
					wantsCall = !!step.call;
					if (step.lang !== lang) {
						lang = step.lang;
						applyTexts();
					}
					if (step.done) {
						finish();
						return;
					}
					if (!revealed) {
						showQuestion(step.message);
					} else {
						question.textContent = step.message;
					}
					showChips(step.suggestions, step.multi, step.solo);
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
					/* The question and its options come back as they were. */
					if (revealed) {
						showQuestion(asked);
						showChips(before.list, before.multi, before.solo);
					}
					question.classList.remove('is-old');
					Array.prototype.forEach.call(chips.querySelectorAll('.is-picked'), function (chip) {
						chip.classList.remove('is-picked');
					});
					if (!brief) {
						sum.hidden = true;
						tall = 0;
					}
					ask.classList.remove('is-sent');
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

		applyTexts();
		if (!startEntrance()) {
			startRotation();
		}
		syncPlaceholder();
		grow();
		fit();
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
