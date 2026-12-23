<?php
/**
 * Plugin Name:       DAY Brief
 * Plugin URI:        https://github.com/daystudioab/day-brief
 * Description:       En ruta där besökaren beskriver sitt projekt. En AI-agent ställer följdfrågor, föreslår funktioner och bygger en brief, på svenska eller engelska.
 * Version:           0.4.35
 * Author:            DAY Studio AB
 * Author URI:        https://studioday.se
 * Requires at least: 6.0
 * Requires PHP:      7.4
 * License:           GPL-2.0-or-later
 * Update URI:        https://github.com/daystudioab/day-brief
 * Text Domain:       day-brief
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

define( 'DBR_VERSION', '0.4.35' );
define( 'DBR_FILE', __FILE__ );
define( 'DBR_PATH', plugin_dir_path( __FILE__ ) );
define( 'DBR_URL', plugin_dir_url( __FILE__ ) );

require_once DBR_PATH . 'includes/class-dbr-options.php';
require_once DBR_PATH . 'includes/class-dbr-form.php';
require_once DBR_PATH . 'includes/class-dbr-api.php';
require_once DBR_PATH . 'includes/class-dbr-settings.php';
require_once DBR_PATH . 'includes/class-dbr-updater.php';

\DAY_Brief\Updater::init();

/**
 * Assets, lead post type and shortcode.
 */
function dbr_init() {
	wp_register_script( 'day-brief', DBR_URL . 'assets/js/day-brief.js', array(), DBR_VERSION, true );
	wp_register_style( 'day-brief', DBR_URL . 'assets/css/day-brief.css', array(), DBR_VERSION );

	register_post_type(
		'day_brief_lead',
		array(
			'labels'          => array(
				'name'          => 'Förfrågningar',
				'singular_name' => 'Förfrågan',
				'menu_name'     => 'DAY Brief',
				'all_items'     => 'Förfrågningar',
				'edit_item'     => 'Förfrågan',
				'search_items'  => 'Sök förfrågningar',
				'not_found'     => 'Inga förfrågningar ännu.',
			),
			'public'          => false,
			'show_ui'         => true,
			'show_in_menu'    => true,
			'menu_icon'       => 'dashicons-edit-page',
			'capability_type' => 'post',
			'capabilities'    => array( 'create_posts' => 'do_not_allow' ),
			'map_meta_cap'    => true,
			'supports'        => array( 'title', 'editor' ),
		)
	);

	add_shortcode( 'day_brief', array( 'DAY_Brief\Form', 'shortcode' ) );
}
add_action( 'init', 'dbr_init' );

add_action( 'rest_api_init', array( 'DAY_Brief\Api', 'register_routes' ) );
add_action( 'admin_menu', array( 'DAY_Brief\Settings', 'menu' ) );
add_action( 'admin_init', array( 'DAY_Brief\Settings', 'register' ) );

/**
 * Elementor widget (optional: the shortcode works without Elementor).
 *
 * @param \Elementor\Widgets_Manager $widgets_manager Elementor widgets manager.
 */
function dbr_register_widget( $widgets_manager ) {
	require_once DBR_PATH . 'includes/class-dbr-widget.php';
	$widgets_manager->register( new \DAY_Brief\Widget() );
}
add_action( 'elementor/widgets/register', 'dbr_register_widget' );

/**
 * Settings link on the plugins screen.
 *
 * @param array $links Existing links.
 * @return array
 */
function dbr_action_links( $links ) {
	$url = admin_url( 'edit.php?post_type=day_brief_lead&page=day-brief-settings' );
	array_unshift( $links, '<a href="' . esc_url( $url ) . '">Inställningar</a>' );
	return $links;
}
add_filter( 'plugin_action_links_' . plugin_basename( __FILE__ ), 'dbr_action_links' );
