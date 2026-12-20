<?php
/**
 * Updates from the GitHub repo (daystudioab/day-brief).
 *
 * The repo holds dist/update.json with the latest version, a link to the zip
 * and its checksum. The version is fed into WordPress's own update list, so
 * the plugin updates like any other. The plugins screen also gets a
 * "Sök efter uppdatering" link that checks right away.
 *
 * @package DAY_Brief
 */

namespace DAY_Brief;

use WP_Error;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Updater {

	const META    = 'https://raw.githubusercontent.com/daystudioab/day-brief/main/dist/update.json';
	// GitHub's file server keeps a file for up to five minutes. The API answers with the latest commit at once.
	const META_NOW = 'https://api.github.com/repos/daystudioab/day-brief/contents/dist/update.json?ref=main';
	const HOME    = 'https://github.com/daystudioab/day-brief';
	const SLUG    = 'day-brief';
	const CACHE   = 'day_brief_update';
	const ACTION  = 'day_brief_check_update';
	// The package must come from the repo, not from whatever address the file names.
	const ALLOWED = array(
		'https://raw.githubusercontent.com/daystudioab/day-brief/',
		'https://github.com/daystudioab/day-brief/',
	);

	public static function init() {
		add_filter( 'pre_set_site_transient_update_plugins', array( __CLASS__, 'inject' ) );
		add_filter( 'plugins_api', array( __CLASS__, 'info' ), 10, 3 );
		add_filter( 'upgrader_pre_download', array( __CLASS__, 'verify_download' ), 10, 3 );
		add_filter( 'upgrader_source_selection', array( __CLASS__, 'keep_folder' ), 10, 4 );
		add_action( 'upgrader_process_complete', array( __CLASS__, 'forget' ) );
		add_filter( 'plugin_action_links_' . self::basename(), array( __CLASS__, 'action_link' ) );
		add_action( 'admin_post_' . self::ACTION, array( __CLASS__, 'check_now' ) );
		add_action( 'admin_notices', array( __CLASS__, 'notice' ) );
	}

	private static function basename() {
		return plugin_basename( DBR_FILE );
	}

	private static function allowed( $url ) {
		foreach ( self::ALLOWED as $prefix ) {
			if ( is_string( $url ) && 0 === strpos( $url, $prefix ) ) {
				return true;
			}
		}
		return false;
	}

	/**
	 * Latest version according to the repo, kept for six hours (one hour when
	 * GitHub did not answer).
	 *
	 * @param bool $fresh Skip the cache.
	 * @return array|null
	 */
	public static function latest( $fresh = false ) {
		$cached = get_site_transient( self::CACHE );
		if ( ! $fresh && false !== $cached ) {
			return is_array( $cached ) ? $cached : null;
		}
		$info = null;
		if ( $fresh ) {
			$info = self::read( self::META_NOW, 'application/vnd.github.raw+json' );
		}
		if ( ! $info ) {
			$info = self::read( $fresh ? add_query_arg( 't', time(), self::META ) : self::META, 'application/json' );
		}
		set_site_transient( self::CACHE, $info ? $info : 'none', $info ? 6 * HOUR_IN_SECONDS : HOUR_IN_SECONDS );
		return $info;
	}

	/**
	 * Fetch and check one copy of the version file.
	 *
	 * @param string $url    Address of update.json.
	 * @param string $accept Accept header.
	 * @return array|null
	 */
	private static function read( $url, $accept ) {
		$response = wp_remote_get(
			$url,
			array(
				'timeout' => 10,
				'headers' => array( 'Accept' => $accept ),
			)
		);
		if ( is_wp_error( $response ) || 200 !== (int) wp_remote_retrieve_response_code( $response ) ) {
			return null;
		}
		$data = json_decode( wp_remote_retrieve_body( $response ), true );
		return is_array( $data ) && self::valid( $data ) ? $data : null;
	}

	private static function valid( array $data ) {
		return ! empty( $data['version'] )
			&& preg_match( '/^\d+\.\d+\.\d+$/', (string) $data['version'] )
			&& ! empty( $data['package'] )
			&& self::allowed( $data['package'] );
	}

	/**
	 * Add DAY Brief to WordPress's list of plugin updates.
	 *
	 * @param object $transient The update_plugins transient.
	 * @return object
	 */
	public static function inject( $transient ) {
		if ( ! is_object( $transient ) ) {
			return $transient;
		}
		$info = self::latest();
		if ( ! $info ) {
			return $transient;
		}
		$file = self::basename();
		$item = (object) array(
			'id'           => self::HOME,
			'slug'         => self::SLUG,
			'plugin'       => $file,
			'new_version'  => $info['version'],
			'url'          => self::HOME,
			'package'      => $info['package'],
			'requires'     => isset( $info['requires'] ) ? $info['requires'] : '6.0',
			'requires_php' => isset( $info['requires_php'] ) ? $info['requires_php'] : '7.4',
			'tested'       => isset( $info['tested'] ) ? $info['tested'] : '',
			'icons'        => array(),
			'banners'      => array(),
		);
		if ( version_compare( $info['version'], DBR_VERSION, '>' ) ) {
			$transient->response[ $file ] = $item;
			unset( $transient->no_update[ $file ] );
		} else {
			$item->new_version             = DBR_VERSION;
			$transient->no_update[ $file ] = $item;
			unset( $transient->response[ $file ] );
		}
		return $transient;
	}

	/**
	 * "Visa detaljer" on the plugins screen.
	 */
	public static function info( $result, $action, $args ) {
		if ( 'plugin_information' !== $action || empty( $args->slug ) || self::SLUG !== $args->slug ) {
			return $result;
		}
		$info = self::latest();
		if ( ! $info ) {
			return $result;
		}
		$changes = isset( $info['changes'] ) && is_array( $info['changes'] ) ? $info['changes'] : array();
		$list    = $changes ? '<ul><li>' . implode( '</li><li>', array_map( 'esc_html', $changes ) ) . '</li></ul>' : '';
		return (object) array(
			'name'          => 'DAY Brief',
			'slug'          => self::SLUG,
			'version'       => $info['version'],
			'author'        => 'DAY Studio AB',
			'homepage'      => self::HOME,
			'download_link' => $info['package'],
			'requires'      => isset( $info['requires'] ) ? $info['requires'] : '6.0',
			'requires_php'  => isset( $info['requires_php'] ) ? $info['requires_php'] : '7.4',
			'tested'        => isset( $info['tested'] ) ? $info['tested'] : '',
			'last_updated'  => isset( $info['date'] ) ? $info['date'] : '',
			'sections'      => array(
				'description' => '<p>En ruta där besökaren beskriver sitt projekt och en AI-agent bygger en brief.</p>',
				'changelog'   => '<h4>' . esc_html( $info['version'] ) . '</h4>' . $list,
			),
		);
	}

	/**
	 * Download our own package and check its sha256 against update.json before
	 * WordPress installs it. Without the check, write access to the repo's
	 * main branch would be code execution on the site with nothing in between.
	 */
	public static function verify_download( $reply, $package, $upgrader ) {
		if ( false !== $reply || ! self::allowed( $package ) ) {
			return $reply;
		}
		$info = self::latest();
		if ( ! $info || empty( $info['sha256'] ) || $info['package'] !== $package ) {
			return new WP_Error( 'day_brief_no_hash', 'DAY Brief: paketet saknar kontrollsumma i update.json. Uppdateringen avbröts.' );
		}
		if ( ! function_exists( 'download_url' ) ) {
			require_once ABSPATH . 'wp-admin/includes/file.php';
		}
		$file = download_url( $package, 300 );
		if ( is_wp_error( $file ) ) {
			return $file;
		}
		$hash = (string) hash_file( 'sha256', $file );
		if ( ! hash_equals( strtolower( (string) $info['sha256'] ), strtolower( $hash ) ) ) {
			@unlink( $file ); // phpcs:ignore
			return new WP_Error( 'day_brief_bad_hash', 'DAY Brief: paketets kontrollsumma stämmer inte med update.json. Uppdateringen avbröts.' );
		}
		return $file;
	}

	/**
	 * The zip holds the folder "day-brief". If the plugin lives in a folder
	 * with another name, that name is kept.
	 */
	public static function keep_folder( $source, $remote_source, $upgrader, $hook_extra = array() ) {
		global $wp_filesystem;
		if ( empty( $hook_extra['plugin'] ) || self::basename() !== $hook_extra['plugin'] || ! $wp_filesystem ) {
			return $source;
		}
		$want = trailingslashit( $remote_source ) . dirname( self::basename() );
		if ( untrailingslashit( $source ) === $want ) {
			return $source;
		}
		if ( $wp_filesystem->move( untrailingslashit( $source ), $want, true ) ) {
			return trailingslashit( $want );
		}
		return $source;
	}

	public static function forget() {
		delete_site_transient( self::CACHE );
	}

	/* ------------------------------------------------------------------ */
	/* "Sök efter uppdatering" on the plugins screen                      */
	/* ------------------------------------------------------------------ */

	public static function action_link( $links ) {
		if ( current_user_can( 'update_plugins' ) ) {
			$url     = wp_nonce_url( admin_url( 'admin-post.php?action=' . self::ACTION ), self::ACTION );
			$links[] = '<a href="' . esc_url( $url ) . '">Sök efter uppdatering</a>';
		}
		return $links;
	}

	public static function check_now() {
		if ( ! current_user_can( 'update_plugins' ) ) {
			wp_die( 'Du har inte behörighet att uppdatera tillägg.' );
		}
		check_admin_referer( self::ACTION );

		$info = self::latest( true );
		delete_site_transient( 'update_plugins' );
		wp_update_plugins();

		$state = 'failed';
		if ( $info ) {
			$state = version_compare( $info['version'], DBR_VERSION, '>' ) ? 'available' : 'current';
		}
		wp_safe_redirect( add_query_arg( 'day_brief_update', $state, admin_url( 'plugins.php' ) ) );
		exit;
	}

	public static function notice() {
		if ( empty( $_GET['day_brief_update'] ) || ! current_user_can( 'update_plugins' ) ) { // phpcs:ignore WordPress.Security.NonceVerification.Recommended
			return;
		}
		$state = sanitize_key( wp_unslash( $_GET['day_brief_update'] ) ); // phpcs:ignore WordPress.Security.NonceVerification.Recommended
		$info  = self::latest();
		if ( 'available' === $state && $info ) {
			$class   = 'notice-info';
			$message = 'DAY Brief ' . $info['version'] . ' finns att installera. Klicka på "uppdatera nu" vid tillägget i listan.';
		} elseif ( 'current' === $state ) {
			$class   = 'notice-success';
			$message = 'DAY Brief ' . DBR_VERSION . ' är den senaste versionen.';
		} else {
			$class   = 'notice-warning';
			$message = 'DAY Brief kunde inte läsa versionsfilen på GitHub. Kontrollera att repot daystudioab/day-brief går att läsa utan inloggning.';
		}
		echo '<div class="notice ' . esc_attr( $class ) . ' is-dismissible"><p>' . esc_html( $message ) . '</p></div>';
	}
}
