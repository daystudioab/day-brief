<?php
/**
 * Front-end markup, shared by the shortcode and the Elementor widget.
 *
 * The visible texts live in assets/js/day-brief.js, in English and Swedish.
 * The agent decides the language from what the visitor writes.
 *
 * @package DAY_Brief
 */

namespace DAY_Brief;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Form {

	public static function default_placeholders() {
		return array(
			'en' => "Describe your project\nWhat do you need help with?\nA new brand, a website, an AI agent?\nTell us where you want to be in a year",
			'sv' => "Beskriv ditt projekt\nVad behöver du hjälp med?\nEtt nytt varumärke, en sajt, en AI-agent?\nBerätta var ni vill vara om ett år",
		);
	}

	private static function lines( $text ) {
		$lines = array_map( 'sanitize_text_field', preg_split( '/\r\n|\r|\n/', (string) $text ) );
		return array_values( array_filter( $lines, 'strlen' ) );
	}

	public static function shortcode( $atts ) {
		$atts = shortcode_atts(
			array(
				'lang' => '',
				'mix'  => '1',
				'compact' => '1',
				'surface' => 'frame',
				'reveal'  => '1',
				'brief'   => 'outside',
			),
			$atts,
			'day_brief'
		);
		return self::render(
			array(
				'lang' => $atts['lang'],
				'mix'  => ! in_array( strtolower( (string) $atts['mix'] ), array( '0', 'no', 'false' ), true ),
				'compact' => ! in_array( strtolower( (string) $atts['compact'] ), array( '0', 'no', 'false' ), true ),
				'tone'    => 'tone' === strtolower( (string) $atts['surface'] ),
				'outside' => 'inside' !== strtolower( (string) $atts['brief'] ),
				'reveal'  => ! in_array( strtolower( (string) $atts['reveal'] ), array( '0', 'no', 'false' ), true ),
			)
		);
	}

	/**
	 * @param array $args placeholders_en, placeholders_sv, lang ('', 'en' or 'sv'), mix (bool).
	 * @return string
	 */
	public static function render( $args ) {
		wp_enqueue_script( 'day-brief' );
		wp_enqueue_style( 'day-brief' );

		$defaults = self::default_placeholders();
		$en       = self::lines( ! empty( $args['placeholders_en'] ) ? $args['placeholders_en'] : $defaults['en'] );
		$sv       = self::lines( ! empty( $args['placeholders_sv'] ) ? $args['placeholders_sv'] : $defaults['sv'] );
		$lang     = isset( $args['lang'] ) && in_array( $args['lang'], array( 'en', 'sv' ), true ) ? $args['lang'] : '';
		$uid      = wp_unique_id( 'dbr-' );

		$config = array(
			'rest' => esc_url_raw( rest_url( 'day-brief/v1/' ) ),
			'ai'   => Options::ai_enabled(),
			'lang' => $lang,
			'mix'  => ! isset( $args['mix'] ) || (bool) $args['mix'],
			'outside' => ! isset( $args['outside'] ) || (bool) $args['outside'],
			'reveal' => ! isset( $args['reveal'] ) || (bool) $args['reveal'],
			'sv'   => (object) Options::swedish_names(),
			'ph'   => array(
				'en' => $en,
				'sv' => $sv,
			),
		);

		ob_start();
		?>
		<div class="dbr<?php echo ( ! isset( $args['compact'] ) || $args['compact'] ) ? ' is-compact' : ''; ?><?php echo ! empty( $args['tone'] ) ? ' dbr--tone' : ''; ?>" data-dbr="<?php echo esc_attr( wp_json_encode( $config ) ); ?>">
			<div class="dbr__frame">
				<div class="dbr__main">
					<div class="dbr__scroll">
						<div class="dbr__log" hidden></div>

						<p class="dbr__q" hidden aria-live="polite"></p>
						<div class="dbr__chips" hidden></div>

						<form class="dbr__ask" novalidate>

							<div class="dbr__box">
								<textarea class="dbr__input" id="<?php echo esc_attr( $uid ); ?>-input" rows="1" maxlength="<?php echo (int) Api::MAX_FIRST; ?>" autocomplete="off"></textarea>
								<span class="dbr__ph" aria-hidden="true"></span>
							</div>
							<button type="submit" class="dbr__go">
								<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" focusable="false"><path d="M4 12h15M13 5.5l6.5 6.5-6.5 6.5" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>
							</button>
						</form>

						<p class="dbr__status" role="status" aria-live="polite"></p>
						<button type="button" class="dbr__text-btn dbr__skip" hidden></button><?php // Kept hidden: reserved for a later "send now" option. ?>

						<form class="dbr__contact" hidden novalidate>
							<div class="dbr__pair">
								<div class="dbr__field">
									<label class="dbr__label" for="<?php echo esc_attr( $uid ); ?>-name" data-t="name"></label>
									<input class="dbr__line" id="<?php echo esc_attr( $uid ); ?>-name" name="name" type="text" maxlength="120" autocomplete="name">
								</div>
								<div class="dbr__field">
									<label class="dbr__label" for="<?php echo esc_attr( $uid ); ?>-email" data-t="email"></label>
									<input class="dbr__line" id="<?php echo esc_attr( $uid ); ?>-email" name="email" type="email" maxlength="190" autocomplete="email">
								</div>
							</div>
							<div class="dbr__hp" aria-hidden="true">
								<label>Website <input type="text" name="website" tabindex="-1" autocomplete="off"></label>
							</div>
							<div class="dbr__row">
								<button type="submit" class="dbr__btn dbr__send" data-t="send"></button>
								<span class="dbr__note" data-t="reply"></span>
							</div>
						</form>

						<p class="dbr__done" hidden tabindex="-1"></p>
					</div>
				</div>

				<aside class="dbr__brief" hidden>
					<h3 class="dbr__brief-title"></h3>
					<dl class="dbr__rows"></dl>
				</aside>
			</div>
			<p class="dbr__note dbr__ai-note" data-t="ai_note"></p>
		</div>
		<?php
		return ob_get_clean();
	}
}
