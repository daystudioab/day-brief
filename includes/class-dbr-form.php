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
				'dim'     => '25',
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
				'dim'     => $atts['dim'],
				'reveal'  => ! in_array( strtolower( (string) $atts['reveal'] ), array( '0', 'no', 'false' ), true ),
			)
		);
	}

	/**
	 * If the script file never arrives, the box would stand empty and silent. This small inline
	 * script asks for the file once more, and after that shows the email address instead.
	 */
	private static function rescue() {
		static $printed = false;
		if ( $printed ) {
			return '';
		}
		$printed = true;
		$src     = wp_json_encode( DBR_URL . 'assets/js/day-brief.js?ver=' . DBR_VERSION . '&retry=1' );
		return '<script>(function(){function left(){return [].filter.call(document.querySelectorAll(".dbr[data-dbr]"),function(n){return !n.dbrReady})}'
			. 'function show(){left().forEach(function(n){var f=n.querySelector(".dbr__fallback");if(f){f.hidden=false;n.querySelector(".dbr__frame").hidden=true}})}'
			. 'function check(){if(!left().length){return}var s=document.createElement("script");s.src=' . $src . ';s.onload=function(){setTimeout(show,300)};s.onerror=show;document.head.appendChild(s)}'
			. 'function wait(){setTimeout(check,2500)}if(document.readyState==="complete"){wait()}else{window.addEventListener("load",wait)}})();</script>';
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
			'dim'    => isset( $args['dim'] ) && is_numeric( $args['dim'] ) ? max( 0, min( 100, (int) $args['dim'] ) ) : 25,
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
			<?php $mail = sanitize_email( (string) Options::get( 'public_email' ) ); ?>
			<?php if ( is_email( $mail ) ) : ?>
			<p class="dbr__fallback" hidden><?php echo 0 === strpos( get_locale(), 'sv' ) || 'sv' === $lang ? 'Berätta om ditt projekt:' : 'Tell us about your project:'; ?> <a href="mailto:<?php echo esc_attr( $mail ); ?>"><?php echo esc_html( $mail ); ?></a></p>
			<?php endif; ?>
			<div class="dbr__frame">
				<div class="dbr__main">
					<div class="dbr__scroll">
						<div class="dbr__log" hidden></div>

						<p class="dbr__q" hidden aria-live="polite"></p>

						<form class="dbr__ask" novalidate>

							<div class="dbr__box">
								<textarea class="dbr__input" id="<?php echo esc_attr( $uid ); ?>-input" rows="1" maxlength="<?php echo (int) Api::MAX_FIRST; ?>" autocomplete="off"></textarea>
								<span class="dbr__ph" aria-hidden="true"></span>
							</div>
							<button type="submit" class="dbr__go">
								<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" focusable="false"><path d="M4 12h15M13 5.5l6.5 6.5-6.5 6.5" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>
							</button>
						</form>
						<div class="dbr__chips" hidden></div>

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

			</div>
			<p class="dbr__sum" aria-live="polite" hidden></p>
			<p class="dbr__note dbr__ai-note" data-t="ai_note"></p>
		</div>
		<?php echo self::rescue(); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?>
		<?php
		return ob_get_clean();
	}
}
