<?php
/**
 * Settings screen (under DAY Brief in the admin menu).
 *
 * @package DAY_Brief
 */

namespace DAY_Brief;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Settings {

	public static function menu() {
		add_submenu_page(
			'edit.php?post_type=day_brief_lead',
			'DAY Brief – inställningar',
			'Inställningar',
			'manage_options',
			'day-brief-settings',
			array( __CLASS__, 'page' )
		);
	}

	public static function register() {
		register_setting(
			'day_brief',
			Options::KEY,
			array(
				'type'              => 'array',
				'sanitize_callback' => array( __CLASS__, 'sanitize' ),
			)
		);
	}

	public static function sanitize( $input ) {
		$old   = Options::all();
		$input = is_array( $input ) ? $input : array();
		$out   = array();

		// An empty key field keeps the saved key; the field never shows it.
		$key            = isset( $input['api_key'] ) ? trim( sanitize_text_field( $input['api_key'] ) ) : '';
		$out['api_key'] = '' !== $key ? $key : $old['api_key'];
		if ( ! empty( $input['api_key_clear'] ) ) {
			$out['api_key'] = '';
		}

		$out['model']        = isset( $input['model'] ) ? sanitize_text_field( $input['model'] ) : $old['model'];
		$out['notify_email'] = isset( $input['notify_email'] ) ? sanitize_email( $input['notify_email'] ) : $old['notify_email'];
		$out['public_email'] = isset( $input['public_email'] ) ? sanitize_email( $input['public_email'] ) : $old['public_email'];
		$out['studio']       = isset( $input['studio'] ) ? sanitize_text_field( $input['studio'] ) : $old['studio'];
		$out['services']     = isset( $input['services'] ) ? sanitize_textarea_field( $input['services'] ) : $old['services'];
		$out['not_offered']  = isset( $input['not_offered'] ) ? sanitize_text_field( $input['not_offered'] ) : $old['not_offered'];
		$out['per_hour']     = isset( $input['per_hour'] ) ? max( 1, min( 500, absint( $input['per_hour'] ) ) ) : $old['per_hour'];
		$out['per_day']      = isset( $input['per_day'] ) ? max( 1, min( 20000, absint( $input['per_day'] ) ) ) : $old['per_day'];
		return $out;
	}

	public static function page() {
		if ( ! current_user_can( 'manage_options' ) ) {
			return;
		}
		$o          = Options::all();
		$name       = Options::KEY;
		$from_const = defined( 'DAY_BRIEF_API_KEY' ) && DAY_BRIEF_API_KEY;
		$last_error = get_option( 'day_brief_last_error', '' );
		$timing     = get_option( 'day_brief_last_timing', array() );
		?>
		<div class="wrap">
			<h1>DAY Brief</h1>
			<p>Lägg in formuläret med Elementor-widgeten <strong>DAY Brief</strong> eller kortkoden <code>[day_brief]</code>.</p>

			<form method="post" action="options.php">
				<?php settings_fields( 'day_brief' ); ?>
				<table class="form-table" role="presentation">
					<tr>
						<th scope="row"><label for="dbr-key">API-nyckel (Anthropic)</label></th>
						<td>
							<?php if ( $from_const ) : ?>
								<p>Nyckeln läses från <code>DAY_BRIEF_API_KEY</code> i wp-config.php.</p>
							<?php else : ?>
								<input type="password" id="dbr-key" name="<?php echo esc_attr( $name ); ?>[api_key]" value="" class="regular-text" autocomplete="new-password" placeholder="<?php echo $o['api_key'] ? 'Sparad. Lämna tomt för att behålla.' : 'sk-ant-…'; ?>">
								<?php if ( $o['api_key'] ) : ?>
									<label style="margin-left:12px"><input type="checkbox" name="<?php echo esc_attr( $name ); ?>[api_key_clear]" value="1"> Ta bort nyckeln</label>
								<?php endif; ?>
								<p class="description">Utan nyckel fungerar rutan som ett vanligt formulär, utan följdfrågor. Säkrast är att lägga nyckeln i wp-config.php: <code>define( 'DAY_BRIEF_API_KEY', '…' );</code></p>
							<?php endif; ?>
							<p class="description">Status: <strong><?php echo Options::ai_enabled() ? 'AI-hjälpen är på' : 'AI-hjälpen är av'; ?></strong><?php echo $last_error ? ' · Senaste fel: ' . esc_html( $last_error ) : ''; ?></p>
						</td>
					</tr>
					<tr>
						<th scope="row"><label for="dbr-model">Modell</label></th>
						<td>
							<input type="text" id="dbr-model" name="<?php echo esc_attr( $name ); ?>[model]" value="<?php echo esc_attr( $o['model'] ); ?>" class="regular-text">
							<p class="description">En liten och snabb modell räcker, och den avgör mest hur snabbt agenten svarar.</p>
							<?php if ( ! empty( $timing['total'] ) ) : ?>
								<p class="description">Senaste svaret (<?php echo esc_html( $timing['at'] ); ?>, <?php echo esc_html( $timing['model'] ); ?>): <?php echo ! empty( $timing['first'] ) ? 'första orden efter <strong>' . esc_html( number_format_i18n( $timing['first'], 1 ) ) . ' s</strong>, ' : ''; ?>hela svaret efter <strong><?php echo esc_html( number_format_i18n( $timing['total'], 1 ) ); ?> s</strong>.</p>
							<?php endif; ?>
						</td>
					</tr>
					<tr>
						<th scope="row"><label for="dbr-mail">Skicka förfrågningar till</label></th>
						<td><input type="email" id="dbr-mail" name="<?php echo esc_attr( $name ); ?>[notify_email]" value="<?php echo esc_attr( $o['notify_email'] ); ?>" class="regular-text"></td>
					</tr>
					<tr>
						<th scope="row"><label for="dbr-public">Mejladress som visas om rutan inte kan laddas</label></th>
						<td><input type="email" id="dbr-public" name="<?php echo esc_attr( $name ); ?>[public_email]" value="<?php echo esc_attr( $o['public_email'] ); ?>" class="regular-text"></td>
					</tr>
					<tr>
						<th scope="row"><label for="dbr-studio">Så beskrivs studion för AI:n</label></th>
						<td><input type="text" id="dbr-studio" name="<?php echo esc_attr( $name ); ?>[studio]" value="<?php echo esc_attr( $o['studio'] ); ?>" class="large-text"></td>
					</tr>
					<tr>
						<th scope="row"><label for="dbr-services">Tjänster och budget</label></th>
						<td>
							<textarea id="dbr-services" name="<?php echo esc_attr( $name ); ?>[services]" rows="8" class="large-text code"><?php echo esc_textarea( $o['services'] ); ?></textarea>
							<p class="description">En tjänst per rad: <code>Namn | vad den omfattar | budgetintervall | svenskt namn</code>. Budget och svenskt namn är valfria, till exempel <code>Website | Design and build | €8,000–20,000 | Webbplats</code>.</p>
							<p class="description">Det svenska namnet visas i briefen när besökaren skriver på svenska. Standardtjänsterna har svenska namn även om fältet är tomt.</p>
							<p class="description">Står det intervall här föreslår agenten dem som svarsalternativ. Annars frågar den öppet efter budget. Agenten hittar aldrig på egna belopp: budgeten i briefen är antingen ett intervall härifrån eller besökarens egna siffror.</p>
						</td>
					</tr>
					<tr>
						<th scope="row"><label for="dbr-not">Det här gör vi inte</label></th>
						<td><input type="text" id="dbr-not" name="<?php echo esc_attr( $name ); ?>[not_offered]" value="<?php echo esc_attr( $o['not_offered'] ); ?>" class="large-text">
							<p class="description">Skriv med komman emellan. Agenten säger rakt ut att ni inte gör det. Sådant som varken står här eller bland tjänsterna tackar den också nej till.</p>
						</td>
					</tr>
					<tr>
						<th scope="row">Gränser</th>
						<td>
							<label>AI-svar per besökare och timme <input type="number" min="1" max="500" name="<?php echo esc_attr( $name ); ?>[per_hour]" value="<?php echo esc_attr( $o['per_hour'] ); ?>" class="small-text"></label><br>
							<label>AI-svar totalt per dygn <input type="number" min="1" max="20000" name="<?php echo esc_attr( $name ); ?>[per_day]" value="<?php echo esc_attr( $o['per_day'] ); ?>" class="small-text"></label>
							<p class="description">Ett samtal är högst åtta AI-svar. Dygnsgränsen sätter ett tak för kostnaden.</p>
						</td>
					</tr>
				</table>
				<?php submit_button(); ?>
			</form>
		</div>
		<?php
	}
}
