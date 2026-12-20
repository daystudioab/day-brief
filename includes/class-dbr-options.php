<?php
/**
 * Options: defaults, reading and parsing.
 *
 * @package DAY_Brief
 */

namespace DAY_Brief;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Options {

	const KEY = 'day_brief_options';

	public static function defaults() {
		return array(
			'api_key'      => '',
			'model'        => 'claude-haiku-5-5',
			'notify_email' => get_option( 'admin_email' ),
			'studio'       => 'DAY Studio, a small independent design studio in Sweden',
			// One service per line: Name | what it covers | budget range (optional).
			'services'     => implode(
				"\n",
				array(
					'Brand identity | Logo, visual identity, guidelines |',
					'Art direction | Look and feel for campaigns, imagery and content |',
					'Website | Design and build of a marketing or company website |',
					'E-commerce | Online store design and build, for example on Shopify |',
					'AI | Creative workflows, brand-trained agents, design automation, SEO and AI search |',
				)
			),
			'per_hour'     => 40,
			'per_day'      => 600,
		);
	}

	public static function all() {
		$saved = get_option( self::KEY, array() );
		$saved = is_array( $saved ) ? $saved : array();
		// Version 0.1 saved limits meant for one draft per visit. A conversation needs more.
		if ( isset( $saved['per_hour'], $saved['per_day'] ) && 6 === (int) $saved['per_hour'] && 150 === (int) $saved['per_day'] ) {
			unset( $saved['per_hour'], $saved['per_day'] );
		}
		return wp_parse_args( $saved, self::defaults() );
	}

	public static function get( $name ) {
		$all = self::all();
		return isset( $all[ $name ] ) ? $all[ $name ] : null;
	}

	/**
	 * The API key. A constant in wp-config.php wins over the saved setting.
	 */
	public static function api_key() {
		if ( defined( 'DAY_BRIEF_API_KEY' ) && DAY_BRIEF_API_KEY ) {
			return (string) DAY_BRIEF_API_KEY;
		}
		return trim( (string) self::get( 'api_key' ) );
	}

	public static function ai_enabled() {
		return '' !== self::api_key();
	}

	/**
	 * Parsed services: array of [ name, about, budget ].
	 */
	public static function services() {
		$out   = array();
		$lines = preg_split( '/\r\n|\r|\n/', (string) self::get( 'services' ) );
		foreach ( $lines as $line ) {
			$parts = array_map( 'trim', explode( '|', $line ) );
			if ( empty( $parts[0] ) ) {
				continue;
			}
			$out[] = array(
				'name'   => sanitize_text_field( $parts[0] ),
				'about'  => isset( $parts[1] ) ? sanitize_text_field( $parts[1] ) : '',
				'budget' => isset( $parts[2] ) ? sanitize_text_field( $parts[2] ) : '',
			);
		}
		return $out;
	}

	public static function service_names() {
		return array_values( array_unique( wp_list_pluck( self::services(), 'name' ) ) );
	}

	/**
	 * Unique, non-empty budget ranges, in the order they are listed.
	 */
	public static function budgets() {
		$budgets = array_filter( wp_list_pluck( self::services(), 'budget' ) );
		return array_values( array_unique( $budgets ) );
	}
}
