/* DAY Brief. No dependencies. */
(function () {
	'use strict';

	var MIN_NOTES = 15;
	var TOKEN_MIN_AGE = 2200; // The server rejects tokens younger than two seconds.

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

		var t = config.t;
		var form = root.querySelector('.dbr__form');
		var notes = root.querySelector('.dbr__notes');
		var shapeBtn = root.querySelector('.dbr__shape');
		var sendBtn = root.querySelector('.dbr__send');
		var brief = root.querySelector('.dbr__brief');
		var status = root.querySelector('.dbr__status');
		var done = root.querySelector('.dbr__done');
		var questions = root.querySelector('.dbr__questions');
		var chips = Array.prototype.slice.call(root.querySelectorAll('.dbr__chip'));
		var field = function (name) {
			return form.elements[name] || null;
		};

		var token = null;
		var tokenAt = 0;
		var tokenPromise = null;
		var busy = false;

		/* Textareas grow with their content. */
		function grow(el) {
			el.style.height = 'auto';
			el.style.height = el.scrollHeight + 2 + 'px';
		}
		var areas = Array.prototype.slice.call(root.querySelectorAll('textarea.dbr__input'));
		areas.forEach(function (el) {
			el.addEventListener('input', function () {
				grow(el);
			});
		});
		window.addEventListener('resize', function () {
			areas.forEach(grow);
		});

		function say(message, isError) {
			status.textContent = message || '';
			status.classList.toggle('is-error', !!isError);
		}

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
		form.addEventListener(
			'focusin',
			function () {
				getToken().catch(function () {});
			},
			{ once: true }
		);

		function matureToken() {
			return getToken().then(function (value) {
				var wait = TOKEN_MIN_AGE - (Date.now() - tokenAt);
				if (wait <= 0) {
					return value;
				}
				return new Promise(function (resolve) {
					setTimeout(function () {
						resolve(value);
					}, wait);
				});
			});
		}

		function post(path, body) {
			return matureToken().then(function (value) {
				body.token = value;
				body.website = field('website') ? field('website').value : '';
				return fetch(config.rest + path, {
					method: 'POST',
					credentials: 'omit',
					headers: { 'Content-Type': 'application/json' },
					body: JSON.stringify(body)
				}).then(function (res) {
					return res
						.json()
						.catch(function () {
							return {};
						})
						.then(function (data) {
							return { ok: res.ok, status: res.status, data: data };
						});
				});
			});
		}

		function setBusy(btn, on, label) {
			busy = on;
			if (shapeBtn) {
				shapeBtn.disabled = on;
			}
			sendBtn.disabled = on;
			btn.classList.toggle('is-busy', on);
			btn.textContent = label;
		}

		function notesOk() {
			var ok = notes.value.trim().length >= MIN_NOTES;
			notes.setAttribute('aria-invalid', ok ? 'false' : 'true');
			if (!ok) {
				say(t.err_short, true);
				notes.focus();
			}
			return ok;
		}

		/* ---------------------------------------------------------------- */
		/* Brief                                                            */
		/* ---------------------------------------------------------------- */

		chips.forEach(function (chip) {
			chip.addEventListener('click', function () {
				chip.setAttribute('aria-pressed', chip.getAttribute('aria-pressed') === 'true' ? 'false' : 'true');
			});
		});

		function fill(data) {
			var types = data.project_types || [];
			chips.forEach(function (chip) {
				chip.setAttribute('aria-pressed', types.indexOf(chip.getAttribute('data-value')) !== -1 ? 'true' : 'false');
			});
			field('goal').value = data.goal || '';
			field('scope').value = (data.scope || []).join('\n');
			field('timeline').value = data.timeline || '';
			if (field('budget')) {
				field('budget').value = data.budget || '';
			}

			var list = questions.querySelector('.dbr__list');
			list.textContent = '';
			(data.questions || []).forEach(function (question) {
				var li = document.createElement('li');
				li.textContent = question;
				list.appendChild(li);
			});
			questions.hidden = !list.children.length;

			var first = brief.hidden;
			brief.hidden = false;
			areas.forEach(grow);
			if (first) {
				brief.classList.add('is-in');
				var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
				brief.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'nearest' });
			}
		}

		function readBrief() {
			return {
				project_types: chips
					.filter(function (chip) {
						return chip.getAttribute('aria-pressed') === 'true';
					})
					.map(function (chip) {
						return chip.getAttribute('data-value');
					}),
				goal: field('goal').value,
				scope: field('scope')
					.value.split('\n')
					.map(function (line) {
						return line.replace(/^\s*[-•*]\s*/, '').trim();
					})
					.filter(Boolean),
				timeline: field('timeline').value,
				budget: field('budget') ? field('budget').value : ''
			};
		}

		if (shapeBtn) {
			shapeBtn.addEventListener('click', function () {
				if (busy || !notesOk()) {
					return;
				}
				say('');
				var idle = brief.hidden ? t.shape : t.reshape;
				setBusy(shapeBtn, true, t.shaping);
				post('shape', { notes: notes.value })
					.then(function (res) {
						if (res.ok && res.data.brief) {
							fill(res.data.brief);
							idle = t.reshape;
						} else if (res.status === 429) {
							say(t.err_limit, true);
						} else if (res.data && res.data.code === 'dbr_short') {
							say(t.err_short, true);
						} else {
							say(t.err_generic, true);
						}
					})
					.catch(function () {
						say(t.err_generic, true);
					})
					.then(function () {
						setBusy(shapeBtn, false, idle);
					});
			});
		}

		/* ---------------------------------------------------------------- */
		/* Send                                                             */
		/* ---------------------------------------------------------------- */

		form.addEventListener('submit', function (event) {
			event.preventDefault();
			if (busy || !notesOk()) {
				return;
			}
			var name = field('name');
			var email = field('email');
			var nameOk = name.value.trim().length > 0;
			var emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim());
			name.setAttribute('aria-invalid', nameOk ? 'false' : 'true');
			email.setAttribute('aria-invalid', emailOk ? 'false' : 'true');
			if (!nameOk || !emailOk) {
				say(t.err_contact, true);
				(nameOk ? email : name).focus();
				return;
			}

			say('');
			setBusy(sendBtn, true, t.sending);
			post('send', {
				name: name.value.trim(),
				email: email.value.trim(),
				notes: notes.value,
				has_brief: !brief.hidden,
				brief: brief.hidden ? null : readBrief()
			})
				.then(function (res) {
					if (res.ok && res.data.ok) {
						form.hidden = true;
						done.hidden = false;
						done.focus();
						return;
					}
					say(res.status === 429 ? t.err_limit : t.err_send, true);
					setBusy(sendBtn, false, t.send);
				})
				.catch(function () {
					say(t.err_send, true);
					setBusy(sendBtn, false, t.send);
				});
		});

		areas.forEach(grow);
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
