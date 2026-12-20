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
		return 'eicon-form-horizontal';
	}

	public function get_categories() {
		return array( 'general' );
	}

	public function get_keywords() {
		return array( 'formulär', 'form', 'brief', 'kontakt', 'contact', 'ai', 'day' );
	}

	public function get_script_depends() {
		return array( 'day-brief' );
	}

	public function get_style_depends() {
		return array( 'day-brief' );
	}

	private function labels() {
		return array(
			'label'       => 'Rubrik över rutan',
			'placeholder' => 'Platshållare i rutan',
			'shape'       => 'AI-knappen',
			'reshape'     => 'AI-knappen, andra gången',
			'hint'        => 'Text bredvid AI-knappen',
			'brief_note'  => 'Text under utkastet',
			'send'        => 'Skicka-knappen',
			'reply'       => 'Text bredvid Skicka',
			'done'        => 'Tack-text',
		);
	}

	protected function register_controls() {
		$defaults = Form::default_texts();

		$this->start_controls_section( 'section_texts', array( 'label' => 'Texter' ) );
		foreach ( $this->labels() as $key => $label ) {
			$this->add_control(
				'text_' . $key,
				array(
					'label'       => $label,
					'type'        => Controls_Manager::TEXT,
					'default'     => $defaults[ $key ],
					'label_block' => true,
				)
			);
		}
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
				'label'    => 'Typsnitt (fält och knappar)',
				'selector' => '{{WRAPPER}} .dbr',
			)
		);
		$this->add_group_control(
			Group_Control_Typography::get_type(),
			array(
				'name'     => 'note_typography',
				'label'    => 'Typsnitt (små texter)',
				'selector' => '{{WRAPPER}} .dbr__note, {{WRAPPER}} .dbr__status',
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
		$texts    = array();
		foreach ( array_keys( $this->labels() ) as $key ) {
			if ( isset( $settings[ 'text_' . $key ] ) ) {
				$texts[ $key ] = (string) $settings[ 'text_' . $key ];
			}
		}
		echo Form::render( $texts ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- escaped in Form::render().
	}
}
