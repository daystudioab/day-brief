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
			'public_email' => 'hey@studioday.se', // Shown when the script cannot load.
			'studio'       => 'DAY Studio, a small independent design studio in Sweden',
			// One service per line: Name | what it covers | budget range (optional) | Swedish name (optional).
			'services'     => implode(
				"\n",
				array(
					'Brand identity | Logo, visual identity, art direction, guidelines, packaging, signs and vehicle graphics, magazines and print | | Varumärkesidentitet',
					'Motion design | Animation and moving images for web, social media and campaigns | | Rörlig design',
					'Website | Design and build of websites, changes to an existing site, hosting and support, integrations and custom plugins, app interface design and app development | | Webbplats',
					'E-commerce | Online store design and build, for example on Shopify | | E-handel',
					'AI | Creative workflows, brand-trained agents, AI-generated images and film, SEO and AI search | | AI',
					'Marketing | Google Ads, social media ads, newsletters, social media content, ongoing SEO, copywriting | | Marknadsföring',
				)
			),
			// What the studio says no to, one line of plain words.
			'not_offered'  => 'Photography, filming on location, bookkeeping, legal advice',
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
		// Art direction became part of Brand identity in 0.4.31, and Motion design took its place.
		// Only the untouched standard lines are replaced; a line the owner has edited stays.
		if ( isset( $saved['services'] ) ) {
			$saved['services'] = preg_replace(
				array(
					'/^Art direction \| Look and feel for campaigns, imagery and content(?: \|[^\r\n]*)?/m',
					'/^Brand identity \| Logo, visual identity, guidelines(?=\s*(?:\||$))/m',
				),
				array(
					'Motion design | Animation and moving images for web, social media and campaigns | | Rörlig design',
					'Brand identity | Logo, visual identity, art direction, guidelines',
				),
				(string) $saved['services']
			);
			// 0.4.43: the full list of what the studio does. Again only the untouched standard lines, so
			// a line the owner has changed or removed is left alone.
			$saved['services'] = preg_replace(
				array(
					'/^(Brand identity \|) Logo, visual identity, art direction, guidelines(?=\s*(?:\||$))/m',
					'/^(Website \|) Design and build of a marketing or company website(?=\s*(?:\||$))/m',
					'/^(AI \|) Creative workflows, brand-trained agents, design automation, SEO and AI search((?: *\|[^\r\n]*)?)/m',
				),
				array(
					'$1 Logo, visual identity, art direction, guidelines, packaging, signs and vehicle graphics, magazines and print',
					'$1 Design and build of websites, changes to an existing site, hosting and support, integrations and custom plugins, app interface design and app development',
					'$1 Creative workflows, brand-trained agents, AI-generated images and film, SEO and AI search$2' . "\n" . 'Marketing | Google Ads, social media ads, newsletters, social media content, ongoing SEO, copywriting | | Marknadsföring',
				),
				$saved['services']
			);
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
				'sv'     => isset( $parts[3] ) ? sanitize_text_field( $parts[3] ) : '',
			);
		}
		return $out;
	}

	/**
	 * Swedish names of the services, for the brief shown to a Swedish visitor.
	 * A line without a Swedish name falls back to a built-in translation of the
	 * standard services, and after that to the name as it is.
	 *
	 * @return array Name => Swedish name.
	 */
	public static function swedish_names() {
		$known = array(
			'brand identity' => 'Varumärkesidentitet',
			'art direction'  => 'Art direction',
			'motion design'  => 'Rörlig design',
			'website'        => 'Webbplats',
			'websites'       => 'Webbplats',
			'e-commerce'     => 'E-handel',
			'ai'             => 'AI',
			'marketing'      => 'Marknadsföring',
		);
		$out   = array();
		foreach ( self::services() as $service ) {
			$key = strtolower( $service['name'] );
			if ( '' !== $service['sv'] ) {
				$out[ $service['name'] ] = $service['sv'];
			} elseif ( isset( $known[ $key ] ) ) {
				$out[ $service['name'] ] = $known[ $key ];
			}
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
