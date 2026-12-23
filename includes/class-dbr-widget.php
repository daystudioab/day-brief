<?php
/**
 * Elementor widget: DAY Brief.
 *
 * @package DAY_Brief
 */

namespace DAY_Brief;

use Elementor\Controls_Manager;
use Elementor\Group_Control_Typography;
use Elementor\Widget_Base;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

class Widget extends Widget_Base {

	public function get_name() {
		return 'day-brief';
	}

	public function get_title() {
		return 'DAY Brief';
	}

	public function get_icon() {
		return 'eicon-ai';
	}

	public function get_categories() {
		return array( 'general' );
	}

	public function get_keywords() {
		return array( 'formulär', 'form', 'brief', 'kontakt', 'contact', 'ai', 'agent', 'day' );
	}

	public function get_script_depends() {
		return array( 'day-brief' );
	}

	public function get_style_depends() {
		return array( 'day-brief' );
	}

	protected function register_controls() {
		$defaults = Form::default_placeholders();

		$this->start_controls_section( 'section_content', array( 'label' => 'Rutan' ) );
		$this->add_control(
			'lang',
			array(
				'label'       => 'Språk före första svaret',
				'type'        => Controls_Manager::SELECT,
				'default'     => 'en',
				'options'     => array(
					'en' => 'Engelska',
					'sv' => 'Svenska',
					''   => 'Följ sidans språk',
				),
				'description' => 'Efter första meddelandet följer agenten besökarens språk.',
			)
		);
		$this->add_control(
			'mix',
			array(
				'label'        => 'Växla språk i de växlande texterna',
				'type'         => Controls_Manager::SWITCHER,
				'label_on'     => 'Ja',
				'label_off'    => 'Nej',
				'return_value' => 'yes',
				'default'      => 'yes',
				'description'  => 'Varannan text på engelska och varannan på svenska.',
			)
		);
		$this->add_control(
			'compact',
			array(
				'label'        => 'Starta låg',
				'type'         => Controls_Manager::SWITCHER,
				'label_on'     => 'Ja',
				'label_off'    => 'Nej',
				'return_value' => 'yes',
				'default'      => 'yes',
				'description'  => 'Rutan börjar en rad hög och växer med innehållet. Avstängt börjar den på höjden nedan.',
			)
		);
		$this->add_control(
			'surface',
			array(
				'label'   => 'Rutans yta',
				'type'    => Controls_Manager::SELECT,
				'default' => 'frame',
				'options' => array(
					'frame' => 'Tunn ram',
					'tone'  => 'Ingen ram, svag mörkare ton',
				),
			)
		);
		$this->add_control(
			'tone',
			array(
				'label'       => 'Tonens styrka (%)',
				'type'        => Controls_Manager::SLIDER,
				'range'       => array( 'px' => array( 'min' => 1, 'max' => 15, 'step' => 0.5 ) ),
				'default'     => array( 'size' => 4.5 ),
				'selectors'   => array( '{{WRAPPER}} .dbr' => '--dbr-tone: {{SIZE}}%;' ),
				'condition'   => array( 'surface' => 'tone' ),
				'description' => 'Hur mycket mörkare rutan är än bakgrunden.',
			)
		);
		$this->add_control(
			'brief_place',
			array(
				'label'       => 'Briefens plats',
				'type'        => Controls_Manager::SELECT,
				'default'     => 'outside',
				'options'     => array(
					'outside' => 'Till höger om rutan',
					'inside'  => 'I rutan',
				),
				'description' => 'Till höger kräver plats bredvid rutan, annars visas briefen i den. På mobil kommer den sist.',
			)
		);
		$this->add_control(
			'reveal',
			array(
				'label'        => 'Svep in när rutan syns',
				'type'         => Controls_Manager::SWITCHER,
				'label_on'     => 'Ja',
				'label_off'    => 'Nej',
				'return_value' => 'yes',
				'default'      => 'yes',
				'description'  => 'Ytan sveper fram från vänster, sedan kommer pilen och texten. Spelas en gång och visas inte i redigeraren.',
			)
		);
		$this->add_control(
			'placeholders_en',
			array(
				'label'       => 'Växlande texter (engelska)',
				'type'        => Controls_Manager::TEXTAREA,
				'rows'        => 5,
				'default'     => $defaults['en'],
				'description' => 'En text per rad.',
			)
		);
		$this->add_control(
			'placeholders_sv',
			array(
				'label'       => 'Växlande texter (svenska)',
				'type'        => Controls_Manager::TEXTAREA,
				'rows'        => 5,
				'default'     => $defaults['sv'],
				'description' => 'En text per rad.',
			)
		);
		$this->end_controls_section();

		$this->start_controls_section(
			'section_style',
			array(
				'label' => 'Stil',
				'tab'   => Controls_Manager::TAB_STYLE,
			)
		);
		$this->add_group_control(
			Group_Control_Typography::get_type(),
			array(
				'name'     => 'typography',
				'label'    => 'Typsnitt',
				'selector' => '{{WRAPPER}} .dbr',
			)
		);
		$colors = array(
			'ink'   => array( 'Textfärg', '--dbr-ink' ),
			'muted' => array( 'Dämpad text', '--dbr-muted' ),
			'line'  => array( 'Linjer', '--dbr-line' ),
		);
		foreach ( $colors as $key => $color ) {
			$this->add_control(
				'color_' . $key,
				array(
					'label'     => $color[0],
					'type'      => Controls_Manager::COLOR,
					'selectors' => array( '{{WRAPPER}} .dbr' => $color[1] . ': {{VALUE}};' ),
				)
			);
		}
		$this->add_responsive_control(
			'height',
			array(
				'label'      => 'Rutans höjd',
				'type'       => Controls_Manager::SLIDER,
				'size_units' => array( 'px', 'vh' ),
				'range'      => array(
					'px' => array( 'min' => 320, 'max' => 900 ),
					'vh' => array( 'min' => 30, 'max' => 90 ),
				),
				'selectors'  => array( '{{WRAPPER}} .dbr' => '--dbr-height: {{SIZE}}{{UNIT}};' ),
			)
		);
		$this->add_control(
			'color_frame',
			array(
				'label'     => 'Rutans bakgrund',
				'type'      => Controls_Manager::COLOR,
				'selectors' => array( '{{WRAPPER}} .dbr' => '--dbr-bg: {{VALUE}};' ),
			)
		);
		$this->add_responsive_control(
			'max_width',
			array(
				'label'      => 'Maxbredd',
				'type'       => Controls_Manager::SLIDER,
				'size_units' => array( 'px', '%' ),
				'range'      => array( 'px' => array( 'min' => 320, 'max' => 1600 ) ),
				'selectors'  => array( '{{WRAPPER}} .dbr' => 'max-width: {{SIZE}}{{UNIT}};' ),
			)
		);
		$this->end_controls_section();
	}

	protected function render() {
		$settings = $this->get_settings_for_display();
		echo Form::render( // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- escaped in Form::render().
			array(
				'lang'            => isset( $settings['lang'] ) ? $settings['lang'] : 'en',
				'mix'             => ! isset( $settings['mix'] ) || 'yes' === $settings['mix'],
				'compact'         => ! isset( $settings['compact'] ) || 'yes' === $settings['compact'],
				'tone'            => isset( $settings['surface'] ) && 'tone' === $settings['surface'],
				'outside'         => ! isset( $settings['brief_place'] ) || 'inside' !== $settings['brief_place'],
				'reveal'          => ! isset( $settings['reveal'] ) || 'yes' === $settings['reveal'],
				'placeholders_en' => isset( $settings['placeholders_en'] ) ? $settings['placeholders_en'] : '',
				'placeholders_sv' => isset( $settings['placeholders_sv'] ) ? $settings['placeholders_sv'] : '',
			)
		);
	}
}
