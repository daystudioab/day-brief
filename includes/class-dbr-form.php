<?php
/**
 * Front-end form markup, shared by the shortcode and the Elementor widget.
 *
 * @package DAY_Brief
 */

namespace DAY_Brief;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Form {

	public static function default_texts() {
		return array(
			'label'        => 'Start a project',
			'placeholder'  => 'Tell us what you need, in your own words.',
			'shape'        => 'Shape my brief',
			'shaping'      => 'Shaping',
			'reshape'      => 'Shape again',
			'hint'         => 'AI turns your notes into a first brief. Only this text is sent to the AI.',
			'project'      => 'Project',
			'goal'         => 'Goal',
			'scope'        => 'Scope',
			'timeline'     => 'Timeline',
			'budget'       => 'Budget',
			'budget_none'  => 'Not sure yet',
			'questions'    => 'Worth thinking about',
			'brief_note'   => 'A first draft, not a quote. Edit anything.',
			'name'         => 'Name',
			'email'        => 'Email',
			'send'         => 'Send',
			'sending'      => 'Sending',
			'reply'        => 'We reply within one business day.',
			'done'         => 'Thanks. We have your brief and will be in touch.',
			'err_short'    => 'Write a sentence or two first.',
			'err_contact'  => 'Add your name and a valid email.',
			'err_limit'    => 'That is a lot of drafts. Try again in a while, or just send your notes.',
			'err_generic'  => 'The AI did not answer. You can still send your notes as they are.',
			'err_send'     => 'Something went wrong. Please email us instead.',
		);
	}

	public static function shortcode( $atts ) {
		return self::render( array() );
	}

	/**
	 * @param array $texts Text overrides.
	 * @return string
	 */
	public static function render( $texts ) {
		wp_enqueue_script( 'day-brief' );
		wp_enqueue_style( 'day-brief' );

		$t        = array_merge( self::default_texts(), array_filter( (array) $texts, 'strlen' ) );
		$uid      = wp_unique_id( 'dbr-' );
		$services = Options::service_names();
		$budgets  = Options::budgets();
		$ai       = Options::ai_enabled();

		$config = array(
			'rest' => esc_url_raw( rest_url( 'day-brief/v1/' ) ),
			'ai'   => $ai,
			't'    => $t,
		);

		ob_start();
		?>
		<div class="dbr" data-dbr="<?php echo esc_attr( wp_json_encode( $config ) ); ?>">
			<form class="dbr__form" novalidate>
				<label class="dbr__label" for="<?php echo esc_attr( $uid ); ?>-notes"><?php echo esc_html( $t['label'] ); ?></label>
				<textarea class="dbr__input dbr__notes" id="<?php echo esc_attr( $uid ); ?>-notes" name="notes" rows="2" maxlength="1500" placeholder="<?php echo esc_attr( $t['placeholder'] ); ?>"></textarea>

				<?php if ( $ai ) : ?>
				<div class="dbr__row dbr__row--shape">
					<button type="button" class="dbr__btn dbr__shape"><?php echo esc_html( $t['shape'] ); ?></button>
					<span class="dbr__note"><?php echo esc_html( $t['hint'] ); ?></span>
				</div>
				<?php endif; ?>

				<div class="dbr__brief" hidden>
					<?php if ( $services ) : ?>
					<div class="dbr__field">
						<span class="dbr__label" id="<?php echo esc_attr( $uid ); ?>-project"><?php echo esc_html( $t['project'] ); ?></span>
						<div class="dbr__chips" role="group" aria-labelledby="<?php echo esc_attr( $uid ); ?>-project">
							<?php foreach ( $services as $service ) : ?>
							<button type="button" class="dbr__chip" aria-pressed="false" data-value="<?php echo esc_attr( $service ); ?>"><?php echo esc_html( $service ); ?></button>
							<?php endforeach; ?>
						</div>
					</div>
					<?php endif; ?>

					<div class="dbr__field">
						<label class="dbr__label" for="<?php echo esc_attr( $uid ); ?>-goal"><?php echo esc_html( $t['goal'] ); ?></label>
						<textarea class="dbr__input" id="<?php echo esc_attr( $uid ); ?>-goal" name="goal" rows="1" maxlength="400"></textarea>
					</div>

					<div class="dbr__field">
						<label class="dbr__label" for="<?php echo esc_attr( $uid ); ?>-scope"><?php echo esc_html( $t['scope'] ); ?></label>
						<textarea class="dbr__input" id="<?php echo esc_attr( $uid ); ?>-scope" name="scope" rows="3" maxlength="1200"></textarea>
					</div>

					<div class="dbr__pair">
						<div class="dbr__field">
							<label class="dbr__label" for="<?php echo esc_attr( $uid ); ?>-timeline"><?php echo esc_html( $t['timeline'] ); ?></label>
							<input class="dbr__input" id="<?php echo esc_attr( $uid ); ?>-timeline" name="timeline" type="text" maxlength="120">
						</div>
						<?php if ( $budgets ) : ?>
						<div class="dbr__field">
							<label class="dbr__label" for="<?php echo esc_attr( $uid ); ?>-budget"><?php echo esc_html( $t['budget'] ); ?></label>
							<select class="dbr__input dbr__select" id="<?php echo esc_attr( $uid ); ?>-budget" name="budget">
								<option value=""><?php echo esc_html( $t['budget_none'] ); ?></option>
								<?php foreach ( $budgets as $budget ) : ?>
								<option value="<?php echo esc_attr( $budget ); ?>"><?php echo esc_html( $budget ); ?></option>
								<?php endforeach; ?>
							</select>
						</div>
						<?php endif; ?>
					</div>

					<div class="dbr__field dbr__questions" hidden>
						<span class="dbr__label"><?php echo esc_html( $t['questions'] ); ?></span>
						<ul class="dbr__list"></ul>
					</div>

					<p class="dbr__note dbr__note--brief"><?php echo esc_html( $t['brief_note'] ); ?></p>
				</div>

				<div class="dbr__pair dbr__contact">
					<div class="dbr__field">
						<label class="dbr__label" for="<?php echo esc_attr( $uid ); ?>-name"><?php echo esc_html( $t['name'] ); ?></label>
						<input class="dbr__input" id="<?php echo esc_attr( $uid ); ?>-name" name="name" type="text" maxlength="120" autocomplete="name">
					</div>
					<div class="dbr__field">
						<label class="dbr__label" for="<?php echo esc_attr( $uid ); ?>-email"><?php echo esc_html( $t['email'] ); ?></label>
						<input class="dbr__input" id="<?php echo esc_attr( $uid ); ?>-email" name="email" type="email" maxlength="190" autocomplete="email">
					</div>
				</div>

				<div class="dbr__hp" aria-hidden="true">
					<label>Website <input type="text" name="website" tabindex="-1" autocomplete="off"></label>
				</div>

				<div class="dbr__row dbr__row--send">
					<button type="submit" class="dbr__btn dbr__send"><?php echo esc_html( $t['send'] ); ?></button>
					<span class="dbr__note"><?php echo esc_html( $t['reply'] ); ?></span>
				</div>

				<p class="dbr__status" role="status" aria-live="polite"></p>
			</form>

			<p class="dbr__done" hidden tabindex="-1"><?php echo esc_html( $t['done'] ); ?></p>
		</div>
		<?php
		return ob_get_clean();
	}
}
