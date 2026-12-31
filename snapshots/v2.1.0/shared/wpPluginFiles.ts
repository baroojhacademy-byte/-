export interface PluginFileSpec {
  path: string;
  title: string;
  description: string;
  language: 'php' | 'txt';
  content: string;
}

export function buildWpPluginFiles(
  defaultApiBaseUrl: string,
  defaultUnifiedKey: string
): PluginFileSpec[] {
  const cleanBase = defaultApiBaseUrl.replace(/\/+$/, '');
  const defaultGenerateEndpoint = `${cleanBase}/api/wp-plugin/generate`;
  const safeUnifiedKey = defaultUnifiedKey.replace(/['\\]/g, '');

  const mainPluginPhp = `<?php
/**
 * Plugin Name: افزونه تکمیل محتوای سئو وردپرس + قالب تیروژ (API)
 * Plugin URI:  ${cleanBase}
 * Description: نسخه یکپارچه ۲.۱.۰: ادغام بصری بدون حذف (حفظ ۱۰۰٪ متن و تصاویر قبلی در قالب تیروژ + افزودن ۲ یا ۳ پاراگراف تکمیلی غیرتکراری + کارت های مشخصات، سازگاری، عملکرد، ترکیبات، روتین، FAQ، متادیسکریپشن و توضیح کوتاه)، محافظت کامل از CSS Grid و SVG در وردپرس، حذف کامل نیم‌فاصله، مرور دسته‌بندی محصولات و اتصال یکپارچه با کلید واحد.
 * Version:     2.1.0
 * Author:      SEO Content Appender
 * Text Domain: seo-content-appender
 * Requires at least: 5.4
 * Requires PHP: 7.0
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

define( 'SCA_VERSION', '2.1.0' );
define( 'SCA_PLUGIN_DIR', plugin_dir_path( __FILE__ ) );
define( 'SCA_PLUGIN_URL', plugin_dir_url( __FILE__ ) );
define( 'SCA_DEFAULT_API_URL', '${defaultGenerateEndpoint}' );
define( 'SCA_DEFAULT_SYNC_KEY', '${safeUnifiedKey}' );

require_once SCA_PLUGIN_DIR . 'includes/class-sca-sanitizer.php';
require_once SCA_PLUGIN_DIR . 'includes/class-sca-extractor.php';
require_once SCA_PLUGIN_DIR . 'includes/class-sca-api-client.php';
require_once SCA_PLUGIN_DIR . 'includes/class-sca-admin.php';

/**
 * Return the unified pairing API key (initialized from app bundle or generated securely).
 */
function sca_get_unified_key() {
	$key = trim( (string) get_option( 'sca_sync_secret', '' ) );
	if ( '' === $key ) {
		if ( '' !== SCA_DEFAULT_SYNC_KEY ) {
			$key = SCA_DEFAULT_SYNC_KEY;
		} elseif ( function_exists( 'wp_generate_password' ) ) {
			$key = 'sca_' . wp_generate_password( 28, false, false );
		} else {
			$key = 'sca_' . bin2hex( random_bytes( 14 ) );
		}
		update_option( 'sca_sync_secret', $key );
	}
	return $key;
}

/**
 * Activation hook: initialize default plugin options and unified key.
 */
function sca_activate_plugin() {
	if ( false === get_option( 'sca_connection_mode' ) ) {
		add_option( 'sca_connection_mode', 'unified_app' );
	}
	if ( false === get_option( 'sca_api_url' ) ) {
		add_option( 'sca_api_url', SCA_DEFAULT_API_URL );
	}
	if ( false === get_option( 'sca_default_paragraphs' ) ) {
		add_option( 'sca_default_paragraphs', 3 );
	}
	if ( false === get_option( 'sca_default_output_mode' ) ) {
		add_option( 'sca_default_output_mode', 'tiroojh_merged' );
	}
	if ( false === get_option( 'sca_default_merge_mode' ) ) {
		add_option( 'sca_default_merge_mode', 'merge_styled' );
	}
	if ( false === get_option( 'sca_store_name' ) ) {
		$site_title = get_bloginfo( 'name' );
		add_option( 'sca_store_name', ! empty( $site_title ) ? $site_title : 'فروشگاه لوازم آرایشی تیروژ' );
	}
	if ( false === get_option( 'sca_default_status' ) ) {
		add_option( 'sca_default_status', 'draft' );
	}
	if ( false === get_option( 'sca_history' ) ) {
		add_option( 'sca_history', array() );
	}
	if ( false === get_option( 'sca_sync_jobs' ) ) {
		add_option( 'sca_sync_jobs', array() );
	}
	if ( '' !== SCA_DEFAULT_SYNC_KEY && '' === trim( (string) get_option( 'sca_sync_secret', '' ) ) ) {
		update_option( 'sca_sync_secret', SCA_DEFAULT_SYNC_KEY );
	} else {
		sca_get_unified_key();
	}
}
register_activation_hook( __FILE__, 'sca_activate_plugin' );

/**
 * Output lightweight frontend CSS so Tiroojh cards & merged existing content
 * render identically to the Web Studio preview across all WordPress/WooCommerce themes.
 */
function sca_output_frontend_tiroojh_styles() {
	if ( is_admin() ) {
		return;
	}
	?>
	<style id="sca-tiroojh-frontend-css">
		.sca-tiroojh-wrap,
		.sca-tiroojh-wrap * {
			box-sizing: border-box;
		}
		.sca-tiroojh-wrap {
			direction: rtl;
			text-align: right;
			width: 100%;
			max-width: 100%;
			clear: both;
		}
		.sca-tiroojh-wrap p:empty {
			display: none !important;
			margin: 0 !important;
			padding: 0 !important;
		}
		.sca-tiroojh-wrap svg {
			max-width: none !important;
			flex-shrink: 0;
			display: inline-block;
			vertical-align: middle;
		}
		.sca-tiroojh-existing {
			border: 1.5px solid #dc143c;
			border-radius: 14px;
			padding: 16px 14px;
			margin: 14px 0;
			background-color: #ffffff;
			color: #262626;
			line-height: 1.9;
		}
		.sca-tiroojh-existing h2,
		.sca-tiroojh-existing h3 {
			color: #dc143c;
			font-size: 17px;
			font-weight: 600;
			line-height: 1.55;
			margin: 14px 0 10px 0;
			padding-bottom: 6px;
			border-bottom: 1px solid #f5c2cc;
		}
		.sca-tiroojh-existing h2:first-child,
		.sca-tiroojh-existing h3:first-child {
			margin-top: 0;
		}
		.sca-tiroojh-existing p {
			line-height: 1.9;
			margin: 0 0 12px 0;
			color: #262626;
		}
		.sca-tiroojh-existing ul,
		.sca-tiroojh-existing ol {
			margin: 0 0 14px 0;
			padding-right: 22px;
			line-height: 1.9;
		}
		.sca-tiroojh-existing img {
			max-width: 100%;
			height: auto;
			border-radius: 12px;
			margin: 12px auto;
			display: block;
		}
	</style>
	<?php
}
add_action( 'wp_head', 'sca_output_frontend_tiroojh_styles', 99 );

/**
 * Boot plugin admin & REST API routes.
 */
function sca_boot_plugin() {
	$admin = new SCA_Admin();
	$admin->init();
}
add_action( 'plugins_loaded', 'sca_boot_plugin' );

/**
 * Permission check for REST sync endpoints using the single Unified Key.
 */
function sca_verify_rest_sync_permission( $request ) {
	$header_key = '';
	if ( is_object( $request ) && method_exists( $request, 'get_header' ) ) {
		$header_key = trim( (string) $request->get_header( 'x-sca-sync-key' ) );
		if ( '' === $header_key ) {
			$auth = trim( (string) $request->get_header( 'authorization' ) );
			if ( 0 === stripos( $auth, 'Bearer ' ) ) {
				$header_key = trim( substr( $auth, 7 ) );
			}
		}
	}

	$stored_key = sca_get_unified_key();

	if ( '' !== $header_key && '' !== $stored_key && hash_equals( $stored_key, $header_key ) ) {
		update_option( 'sca_last_app_heartbeat', time(), false );
		return true;
	}

	if ( current_user_can( 'edit_posts' ) ) {
		return true;
	}

	return new WP_Error( 'sca_unauthorized', 'کلید اتصال واحد (Unified Key) مطابقت ندارد.', array( 'status' => 401 ) );
}

/**
 * Register WordPress REST endpoints (/wp-json/sca/v1/...).
 */
add_action( 'rest_api_init', function () {
	// 1. Live health & pairing verification
	register_rest_route( 'sca/v1', '/status', array(
		'methods'             => 'GET',
		'permission_callback' => 'sca_verify_rest_sync_permission',
		'callback'            => function () {
			return rest_ensure_response( array(
				'ok'        => true,
				'version'   => SCA_VERSION,
				'site_name' => get_bloginfo( 'name' ),
				'home_url'  => home_url(),
				'server_ts' => time(),
			) );
		},
	) );

	// 2. Direct post/product extraction from WordPress DB
	register_rest_route( 'sca/v1', '/extract', array(
		'methods'             => 'POST',
		'permission_callback' => 'sca_verify_rest_sync_permission',
		'callback'            => function ( $request ) {
			$url = esc_url_raw( (string) $request->get_param( 'url' ) );
			if ( empty( $url ) ) {
				return new WP_Error( 'sca_missing_url', 'لینک معتبر ارسال نشده است.', array( 'status' => 400 ) );
			}
			$data = SCA_Extractor::extract_from_url( $url );
			if ( is_wp_error( $data ) ) {
				return $data;
			}
			return rest_ensure_response( $data );
		},
	) );

	// 3. Direct append + Publish / Draft upload + optional Yoast/RankMath/ShortDesc sync from Web App
	register_rest_route( 'sca/v1', '/sync-append', array(
		'methods'             => 'POST',
		'permission_callback' => 'sca_verify_rest_sync_permission',
		'callback'            => function ( $request ) {
			$post_id     = absint( $request->get_param( 'post_id' ) );
			$url         = esc_url_raw( (string) $request->get_param( 'url' ) );
			$html        = (string) $request->get_param( 'html' );
			$post_status = sanitize_key( (string) $request->get_param( 'post_status' ) );
			$output_mode = sanitize_key( (string) $request->get_param( 'output_mode' ) );
			$merge_mode  = sanitize_key( (string) $request->get_param( 'merge_mode' ) );

			if ( ! in_array( $post_status, array( 'publish', 'draft', 'keep' ), true ) ) {
				$post_status = 'draft';
			}
			if ( ! in_array( $output_mode, array( 'tiroojh_merged', 'pure_paragraphs' ), true ) ) {
				$output_mode = 'tiroojh_merged';
			}
			if ( ! in_array( $merge_mode, array( 'merge_styled', 'append_only' ), true ) ) {
				$merge_mode = 'merge_styled';
			}

			if ( 0 === $post_id && '' !== $url ) {
				$post_id = SCA_Extractor::resolve_post_id( $url );
			}

			if ( 0 === $post_id ) {
				return new WP_Error(
					'sca_post_not_resolved',
					'نوشته یا محصول متناظر با این لینک در سایت مقصد پیدا نشد.',
					array( 'status' => 404 )
				);
			}

			$options = array(
				'output_mode'       => $output_mode,
				'merge_mode'        => $merge_mode,
				'meta_description'  => sanitize_text_field( (string) $request->get_param( 'meta_description' ) ),
				'english_name'      => sanitize_text_field( (string) $request->get_param( 'english_name' ) ),
				'focus_keyword'     => sanitize_text_field( (string) $request->get_param( 'focus_keyword' ) ),
				'short_description' => (string) $request->get_param( 'short_description' ),
				'update_seo_meta'   => (bool) $request->get_param( 'update_seo_meta' ),
				'update_short_desc' => (bool) $request->get_param( 'update_short_desc' ),
			);

			$result = SCA_Admin::append_content_to_post( $post_id, $html, $post_status, true, $options );
			if ( is_wp_error( $result ) ) {
				return $result;
			}
			return rest_ensure_response( $result );
		},
	) );

	// 4. Reverse-Sync Queue: App polls pending jobs created inside WordPress Admin
	register_rest_route( 'sca/v1', '/jobs/pending', array(
		'methods'             => 'GET',
		'permission_callback' => 'sca_verify_rest_sync_permission',
		'callback'            => function () {
			$jobs    = get_option( 'sca_sync_jobs', array() );
			$pending = array();
			$now     = time();
			$changed = false;

			if ( is_array( $jobs ) ) {
				foreach ( $jobs as $id => $job ) {
					$created = isset( $job['created_at'] ) ? (int) $job['created_at'] : 0;
					if ( $now - $created > 900 ) {
						unset( $jobs[ $id ] );
						$changed = true;
						continue;
					}
					if ( isset( $job['status'] ) && 'pending' === $job['status'] ) {
						$jobs[ $id ]['status']     = 'processing';
						$jobs[ $id ]['claimed_at'] = $now;
						$changed                   = true;
						$pending[]                 = array(
							'job_id'  => $id,
							'payload' => isset( $job['payload'] ) ? $job['payload'] : array(),
						);
					}
				}
				if ( $changed ) {
					update_option( 'sca_sync_jobs', $jobs, false );
				}
			}

			return rest_ensure_response( array(
				'ok'   => true,
				'jobs' => $pending,
			) );
		},
	) );

	// 5. Reverse-Sync Queue: App delivers finished merged SEO content back to WordPress Admin
	register_rest_route( 'sca/v1', '/jobs/complete', array(
		'methods'             => 'POST',
		'permission_callback' => 'sca_verify_rest_sync_permission',
		'callback'            => function ( $request ) {
			$job_id = sanitize_text_field( (string) $request->get_param( 'job_id' ) );
			$error  = sanitize_text_field( (string) $request->get_param( 'error' ) );
			$result = $request->get_param( 'result' );

			if ( '' === $job_id ) {
				return new WP_Error( 'sca_missing_job', 'شناسه درخواست نامعتبر است.', array( 'status' => 400 ) );
			}

			$jobs = get_option( 'sca_sync_jobs', array() );
			if ( ! is_array( $jobs ) || ! isset( $jobs[ $job_id ] ) ) {
				return new WP_Error( 'sca_job_not_found', 'درخواست مورد نظر یافت نشد.', array( 'status' => 404 ) );
			}

			if ( '' !== $error ) {
				$jobs[ $job_id ]['status'] = 'failed';
				$jobs[ $job_id ]['error']  = $error;
				update_option( 'sca_sync_jobs', $jobs, false );
				return rest_ensure_response( array( 'ok' => true, 'status' => 'failed' ) );
			}

			$output_mode = ( is_array( $result ) && isset( $result['outputMode'] ) && 'pure_paragraphs' === $result['outputMode'] )
				? 'pure_paragraphs'
				: 'tiroojh_merged';

			$raw_html   = is_array( $result ) && isset( $result['html'] ) ? (string) $result['html'] : '';
			$clean_html = SCA_Sanitizer::clean_html_source( $raw_html, $output_mode );

			if ( '' === trim( $clean_html ) ) {
				$jobs[ $job_id ]['status'] = 'failed';
				$jobs[ $job_id ]['error']  = 'خروجی خالی از اپلیکیشن دریافت شد.';
				update_option( 'sca_sync_jobs', $jobs, false );
				return rest_ensure_response( array( 'ok' => true, 'status' => 'failed' ) );
			}

			$raw_short   = is_array( $result ) && isset( $result['shortDescriptionHtml'] ) ? (string) $result['shortDescriptionHtml'] : '';
			$clean_short = '' !== trim( $raw_short ) ? SCA_Sanitizer::clean_html_source( $raw_short, 'tiroojh_merged' ) : '';
			$meta_desc   = is_array( $result ) && isset( $result['metaDescription'] ) ? SCA_Sanitizer::remove_zwnj( sanitize_text_field( (string) $result['metaDescription'] ) ) : '';
			$eng_name    = is_array( $result ) && isset( $result['englishName'] ) ? sanitize_text_field( (string) $result['englishName'] ) : '';
			$main_kws    = is_array( $result ) && isset( $result['mainKeywords'] ) ? (array) $result['mainKeywords'] : array();
			$sec_kws     = is_array( $result ) && isset( $result['secondaryKeywords'] ) ? (array) $result['secondaryKeywords'] : array();

			$formatted = array(
				'html'                 => $clean_html,
				'output_mode'          => $output_mode,
				'zwnj_count'           => SCA_Sanitizer::count_zwnj( $clean_html ),
				'word_count'           => isset( $result['wordCount'] ) ? absint( $result['wordCount'] ) : count( preg_split( '/\\s+/u', wp_strip_all_tags( $clean_html ), -1, PREG_SPLIT_NO_EMPTY ) ),
				'novelty'              => isset( $result['noveltyScore'] ) ? (float) $result['noveltyScore'] : 100,
				'keywordsUsed'         => isset( $result['keywordsUsed'] ) ? (array) $result['keywordsUsed'] : array(),
				'metaDescription'      => $meta_desc,
				'englishName'          => $eng_name,
				'shortDescriptionHtml' => $clean_short,
				'mainKeywords'         => $main_kws,
				'secondaryKeywords'    => $sec_kws,
			);

			$post_id     = isset( $jobs[ $job_id ]['post_id'] ) ? absint( $jobs[ $job_id ]['post_id'] ) : 0;
			$auto_status = isset( $jobs[ $job_id ]['auto_status'] ) ? sanitize_key( $jobs[ $job_id ]['auto_status'] ) : 'none';

			if ( $post_id > 0 && in_array( $auto_status, array( 'publish', 'draft', 'keep' ), true ) ) {
				$job_merge_mode = isset( $jobs[ $job_id ]['merge_mode'] ) && 'append_only' === $jobs[ $job_id ]['merge_mode']
					? 'append_only'
					: 'merge_styled';
				$upload_opts = array(
					'output_mode'       => $output_mode,
					'merge_mode'        => $job_merge_mode,
					'meta_description'  => $meta_desc,
					'english_name'      => $eng_name,
					'focus_keyword'     => ! empty( $main_kws[0] ) ? (string) $main_kws[0] : '',
					'short_description' => $clean_short,
					'update_seo_meta'   => ! empty( $jobs[ $job_id ]['update_seo_meta'] ),
					'update_short_desc' => ! empty( $jobs[ $job_id ]['update_short_desc'] ),
				);
				$uploaded = SCA_Admin::append_content_to_post( $post_id, $clean_html, $auto_status, true, $upload_opts );
				if ( ! is_wp_error( $uploaded ) ) {
					$formatted['auto_uploaded'] = $uploaded;
				}
			}

			$jobs[ $job_id ]['status']       = 'completed';
			$jobs[ $job_id ]['result']       = $formatted;
			$jobs[ $job_id ]['completed_at'] = time();
			update_option( 'sca_sync_jobs', $jobs, false );

			return rest_ensure_response( array(
				'ok'     => true,
				'status' => 'completed',
			) );
		},
	) );
} );
`;

  const sanitizerPhp = `<?php
if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Class SCA_Sanitizer
 * Enforces zero ZWNJ (half-space) characters across ALL modes.
 * Supports:
 * - pure_paragraphs: strictly clean <p>...</p> with zero extra tags/styles.
 * - tiroojh_merged: preserves responsive Tiroojh visual cards + inline SVG icons safely through wp_kses.
 */
class SCA_Sanitizer {

	public static function remove_zwnj( $text ) {
		if ( ! is_string( $text ) || '' === $text ) {
			return '';
		}

		$entities = array(
			'&zwnj;',
			'&#8204;',
			'&#x200c;',
			'&#x200C;',
			'&zwj;',
			'&#8205;',
			'&#x200d;',
			'&#x200D;',
			'&shy;',
		);
		$text = str_replace( $entities, ' ', $text );
		$text = preg_replace( '/[\\x{200B}-\\x{200D}\\x{FEFF}\\x{00AD}]/u', ' ', $text );
		$text = str_replace( array( '&nbsp;', '&#160;', "\\xC2\\xA0" ), ' ', $text );
		$text = preg_replace( '/[ \\t]{2,}/', ' ', $text );

		return $text;
	}

	/**
	 * Extended safe CSS properties so WordPress wp_kses preserves CSS Grid/Flex/Radius/Colors on Tiroojh cards.
	 */
	public static function filter_safe_style_css( $styles ) {
		$extra = array(
			'background',
			'background-color',
			'color',
			'border',
			'border-radius',
			'border-right',
			'border-left',
			'border-top',
			'border-bottom',
			'border-color',
			'padding',
			'padding-right',
			'padding-left',
			'padding-top',
			'padding-bottom',
			'margin',
			'margin-right',
			'margin-left',
			'margin-top',
			'margin-bottom',
			'display',
			'grid-template-columns',
			'gap',
			'flex',
			'flex-direction',
			'flex-wrap',
			'flex-shrink',
			'align-items',
			'justify-content',
			'min-width',
			'max-width',
			'width',
			'height',
			'font-size',
			'font-weight',
			'line-height',
			'text-align',
			'letter-spacing',
			'word-break',
			'box-sizing',
			'vertical-align',
		);
		return array_unique( array_merge( (array) $styles, $extra ) );
	}

	/**
	 * WordPress safecss_filter_attr rejects any CSS containing "(" or ")" by default,
	 * which strips grid-template-columns: repeat(auto-fit, minmax(min(100%, 155px), 1fr)).
	 * Safely allow only repeat/minmax/min/max/calc/rgb/rgba while blocking dangerous constructs.
	 */
	public static function allow_safe_grid_css( $allow_css, $css_test_string ) {
		if ( $allow_css ) {
			return true;
		}
		$css = strtolower( (string) $css_test_string );
		if ( preg_match( '/(expression|javascript|vbscript|url\\s*\\(|@import|behavior|moz-binding)/i', $css ) ) {
			return false;
		}
		if ( preg_match( '/\\b(repeat|minmax|min|max|calc|rgb|rgba)\\s*\\(/i', $css ) ) {
			return true;
		}
		return $allow_css;
	}

	/**
	 * Allowed HTML + inline SVG allowlist (merged from Tiroojh SEO plugin).
	 */
	public static function get_allowed_structured_html() {
		$allowed = wp_kses_allowed_html( 'post' );
		$layout_tags = array( 'div', 'span', 'p', 'h2', 'h3', 'ul', 'ol', 'li', 'strong' );
		foreach ( $layout_tags as $tag ) {
			if ( ! isset( $allowed[ $tag ] ) || ! is_array( $allowed[ $tag ] ) ) {
				$allowed[ $tag ] = array();
			}
			$allowed[ $tag ]['style'] = true;
			$allowed[ $tag ]['class'] = true;
			$allowed[ $tag ]['dir']   = true;
		}

		$svg_common = array(
			'fill'            => true,
			'stroke'          => true,
			'stroke-width'    => true,
			'stroke-linecap'  => true,
			'stroke-linejoin' => true,
			'opacity'         => true,
		);
		$allowed['svg'] = array_merge(
			$svg_common,
			array(
				'xmlns'   => true,
				'width'   => true,
				'height'  => true,
				'viewbox' => true,
				'style'   => true,
				'class'   => true,
			)
		);
		$allowed['path']     = array_merge( $svg_common, array( 'd' => true ) );
		$allowed['circle']   = array_merge( $svg_common, array( 'cx' => true, 'cy' => true, 'r' => true ) );
		$allowed['rect']     = array_merge( $svg_common, array( 'x' => true, 'y' => true, 'width' => true, 'height' => true, 'rx' => true, 'ry' => true ) );
		$allowed['line']     = array_merge( $svg_common, array( 'x1' => true, 'y1' => true, 'x2' => true, 'y2' => true ) );
		$allowed['polyline'] = array_merge( $svg_common, array( 'points' => true ) );
		$allowed['polygon']  = array_merge( $svg_common, array( 'points' => true ) );
		$allowed['g']        = $svg_common;
		return $allowed;
	}

	public static function clean_html_source( $raw_html, $mode = 'tiroojh_merged' ) {
		$text = (string) $raw_html;

		$text = preg_replace( '/^\`\`\`[a-zA-Z]*\\s*/m', '', $text );
		$text = str_replace( '\`\`\`', '', $text );
		$text = preg_replace( '/<!--([\\s\\S]*?)-->/', '', $text );
		$text = preg_replace( '/<(script|style|noscript|iframe)\\b[^>]*>([\\s\\S]*?)<\\/\\1>/i', '', $text );
		$text = preg_replace( '/_{0,2}STRONG_TOKEN_\\d+_{0,2}/i', '', $text );
		$text = self::remove_zwnj( $text );

		if ( 'pure_paragraphs' === $mode ) {
			$allowed_html = array(
				'p' => array(),
			);
			$clean = wp_kses( $text, $allowed_html );

			$paragraphs = array();
			if ( preg_match_all( '/<p>([\\s\\S]*?)<\\/p>/i', $clean, $matches ) && ! empty( $matches[1] ) ) {
				foreach ( $matches[1] as $inner ) {
					$inner = trim( preg_replace( '/\\s+/u', ' ', wp_strip_all_tags( $inner ) ) );
					$inner = self::remove_zwnj( $inner );
					if ( '' !== $inner ) {
						$paragraphs[] = '<p>' . $inner . '</p>';
					}
				}
			} else {
				$lines = preg_split( '/\\r\\n\\r\\n|\\n\\n|\\r\\r/', wp_strip_all_tags( $clean ) );
				foreach ( (array) $lines as $line ) {
					$line = trim( preg_replace( '/\\s+/u', ' ', $line ) );
					$line = self::remove_zwnj( $line );
					if ( '' !== $line ) {
						$paragraphs[] = '<p>' . $line . '</p>';
					}
				}
			}

			return implode( "\\n\\n", $paragraphs );
		}

		// Structured Tiroojh merged mode: preserve safe responsive HTML, CSS Grid repeat/minmax & inline SVG icons
		add_filter( 'safe_style_css', array( __CLASS__, 'filter_safe_style_css' ), 99 );
		add_filter( 'safecss_filter_attr_allow_css', array( __CLASS__, 'allow_safe_grid_css' ), 99, 2 );
		$clean = wp_kses( $text, self::get_allowed_structured_html() );
		remove_filter( 'safecss_filter_attr_allow_css', array( __CLASS__, 'allow_safe_grid_css' ), 99 );
		remove_filter( 'safe_style_css', array( __CLASS__, 'filter_safe_style_css' ), 99 );

		// Restore SVG viewBox casing (wp_kses lowercases it to viewbox) and compact newlines against wpautop
		$clean = str_ireplace( 'viewbox=', 'viewBox=', $clean );
		$clean = preg_replace( '/>\\s+</u', '><', $clean );
		$clean = preg_replace( '/\\r?\\n+/', ' ', $clean );

		return trim( self::remove_zwnj( $clean ) );
	}

	public static function count_zwnj( $text ) {
		if ( preg_match_all( '/[\\x{200B}-\\x{200D}\\x{FEFF}]/u', (string) $text, $m ) ) {
			return count( $m[0] );
		}
		return 0;
	}
}
`;

  const extractorPhp = `<?php
if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Class SCA_Extractor
 * Reads a WordPress post, page, or WooCommerce product URL and extracts title,
 * SEO keywords, tags, current status, and existing content without modifying anything.
 */
class SCA_Extractor {

	public static function resolve_post_id( $url ) {
		$url = trim( (string) $url );
		if ( '' === $url ) {
			return 0;
		}

		$post_id = url_to_postid( $url );
		if ( $post_id > 0 ) {
			return (int) $post_id;
		}

		$decoded = urldecode( $url );
		$post_id = url_to_postid( $decoded );
		if ( $post_id > 0 ) {
			return (int) $post_id;
		}

		$query_str = wp_parse_url( $url, PHP_URL_QUERY );
		if ( ! empty( $query_str ) ) {
			parse_str( $query_str, $params );
			if ( ! empty( $params['p'] ) ) {
				return absint( $params['p'] );
			}
			if ( ! empty( $params['page_id'] ) ) {
				return absint( $params['page_id'] );
			}
		}

		$path = wp_parse_url( $decoded, PHP_URL_PATH );
		if ( ! empty( $path ) ) {
			$slug = basename( untrailingslashit( $path ) );
			if ( ! empty( $slug ) ) {
				$found = get_page_by_path( $slug, OBJECT, array( 'post', 'product', 'page' ) );
				if ( $found instanceof WP_Post ) {
					return (int) $found->ID;
				}
			}
		}

		return 0;
	}

	public static function extract_from_url( $url ) {
		$url = esc_url_raw( trim( (string) $url ) );
		if ( empty( $url ) || ! wp_http_validate_url( $url ) ) {
			return new WP_Error( 'sca_invalid_url', 'فرمت لینک وارد شده معتبر نیست.' );
		}

		$post_id = self::resolve_post_id( $url );

		if ( $post_id > 0 ) {
			$post = get_post( $post_id );
			if ( ! ( $post instanceof WP_Post ) ) {
				return new WP_Error( 'sca_post_not_found', 'نوشته یا محصول مورد نظر یافت نشد.' );
			}

			$title        = get_the_title( $post_id );
			$post_type    = $post->post_type;
			$content_type = ( 'product' === $post_type ) ? 'product' : 'article';
			$keywords     = self::collect_post_keywords( $post_id, $post_type );

			$raw_content = (string) $post->post_content;
			$excerpt     = (string) $post->post_excerpt;

			$plain_parts = array();
			if ( '' !== trim( $excerpt ) ) {
				$plain_parts[] = wp_strip_all_tags( strip_shortcodes( $excerpt ) );
			}
			if ( '' !== trim( $raw_content ) ) {
				$plain_parts[] = wp_strip_all_tags( strip_shortcodes( $raw_content ) );
			}

			if ( 'product' === $post_type && function_exists( 'wc_get_product' ) ) {
				$product = wc_get_product( $post_id );
				if ( $product ) {
					$attrs = array();
					foreach ( $product->get_attributes() as $attr ) {
						$attr_name = wc_attribute_label( $attr->get_name() );
						$vals      = $attr->is_taxonomy()
							? wc_get_product_terms( $post_id, $attr->get_name(), array( 'fields' => 'names' ) )
							: $attr->get_options();
						if ( ! empty( $vals ) ) {
							$attrs[] = $attr_name . ': ' . implode( '، ', (array) $vals );
						}
					}
					if ( ! empty( $attrs ) ) {
						$plain_parts[] = 'ویژگی های محصول: ' . implode( ' | ', $attrs );
					}
				}
			}

			$existing_text = trim( preg_replace( '/\\s+/u', ' ', implode( "\\n\\n", $plain_parts ) ) );
			$word_count    = count( preg_split( '/\\s+/u', $existing_text, -1, PREG_SPLIT_NO_EMPTY ) );

			return array(
				'source'           => 'wordpress_local',
				'post_id'          => $post_id,
				'post_type'        => $post_type,
				'post_status'      => $post->post_status,
				'content_type'     => $content_type,
				'url'              => get_permalink( $post_id ),
				'edit_url'         => admin_url( 'post.php?post=' . $post_id . '&action=edit' ),
				'title'            => html_entity_decode( $title, ENT_QUOTES, 'UTF-8' ),
				'keywords'         => $keywords,
				'existing_content' => $existing_text,
				'word_count'       => $word_count,
				'can_append'       => true,
			);
		}

		$response = wp_remote_get( $url, array(
			'timeout'    => 20,
			'user-agent' => 'Mozilla/5.0 (compatible; SCA-Extractor/' . SCA_VERSION . ')',
		) );

		if ( is_wp_error( $response ) ) {
			return new WP_Error( 'sca_fetch_error', 'خطا در دریافت محتوای لینک: ' . $response->get_error_message() );
		}

		$code = wp_remote_retrieve_response_code( $response );
		$body = wp_remote_retrieve_body( $response );
		if ( $code >= 400 || empty( $body ) ) {
			return new WP_Error( 'sca_http_error', 'صفحه مورد نظر قابل دسترسی نیست (کد HTTP ' . $code . ').' );
		}

		return self::parse_html_fallback( $url, $body );
	}

	private static function collect_post_keywords( $post_id, $post_type ) {
		$keywords = array();

		$meta_keys = array(
			'_yoast_wpseo_focuskw',
			'rank_math_focus_keyword',
			'_aioseop_keywords',
		);

		foreach ( $meta_keys as $key ) {
			$val = get_post_meta( $post_id, $key, true );
			if ( is_string( $val ) && '' !== trim( $val ) ) {
				foreach ( explode( ',', $val ) as $kw ) {
					$kw = trim( $kw );
					if ( '' !== $kw ) {
						$keywords[] = $kw;
					}
				}
			}
		}

		$taxonomies = ( 'product' === $post_type )
			? array( 'product_tag', 'product_cat' )
			: array( 'post_tag', 'category' );

		foreach ( $taxonomies as $tax ) {
			if ( taxonomy_exists( $tax ) ) {
				$terms = wp_get_post_terms( $post_id, $tax, array( 'fields' => 'names' ) );
				if ( ! is_wp_error( $terms ) && is_array( $terms ) ) {
					foreach ( $terms as $term_name ) {
						if ( is_string( $term_name ) && '' !== trim( $term_name ) ) {
							$keywords[] = trim( $term_name );
						}
					}
				}
			}
		}

		return array_values( array_slice( array_unique( $keywords ), 0, 12 ) );
	}

	private static function parse_html_fallback( $url, $html ) {
		$title = '';
		if ( preg_match( '/<h1[^>]*>([\\s\\S]*?)<\\/h1>/i', $html, $m ) ) {
			$title = trim( wp_strip_all_tags( $m[1] ) );
		} elseif ( preg_match( '/<title[^>]*>([\\s\\S]*?)<\\/title>/i', $html, $m ) ) {
			$title = trim( wp_strip_all_tags( $m[1] ) );
		}

		$keywords = array();
		if ( preg_match( '/<meta[^>]+name=(?:"|\\x27)keywords(?:"|\\x27)[^>]+content=(?:"|\\x27)([^"\\x27]+)(?:"|\\x27)/i', $html, $m ) ) {
			foreach ( explode( ',', $m[1] ) as $kw ) {
				$kw = trim( $kw );
				if ( '' !== $kw ) {
					$keywords[] = $kw;
				}
			}
		}

		$clean = preg_replace( '/<(script|style|nav|header|footer|aside)[^>]*>[\\s\\S]*?<\\/\\1>/i', ' ', $html );
		$text  = trim( preg_replace( '/\\s+/u', ' ', wp_strip_all_tags( $clean ) ) );
		$text  = function_exists( 'mb_substr' ) ? mb_substr( $text, 0, 6000 ) : substr( $text, 0, 6000 );
		$words = count( preg_split( '/\\s+/u', $text, -1, PREG_SPLIT_NO_EMPTY ) );

		return array(
			'source'           => 'external_html',
			'post_id'          => 0,
			'post_type'        => 'external',
			'post_status'      => 'external',
			'content_type'     => ( false !== stripos( $url, '/product/' ) ) ? 'product' : 'article',
			'url'              => $url,
			'edit_url'         => '',
			'title'            => html_entity_decode( $title, ENT_QUOTES, 'UTF-8' ),
			'keywords'         => array_values( array_unique( $keywords ) ),
			'existing_content' => $text,
			'word_count'       => $words,
			'can_append'       => false,
		);
	}
}
`;

  const apiClientPhp = `<?php
if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Class SCA_API_Client
 * Connects WordPress to the SEO Content Appender App using ONE Unified Key.
 * Automatically tries direct Bridge first, and if running in private preview (302/403),
 * seamlessly hands off to the live Reverse-Sync Queue with zero 403 errors!
 */
class SCA_API_Client {

	private static function get_safe_user_agent() {
		return 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';
	}

	public static function is_app_sync_live() {
		$last = (int) get_option( 'sca_last_app_heartbeat', 0 );
		return ( $last > 0 && ( time() - $last ) <= 45 );
	}

	public static function enqueue_sync_job( $payload, $post_id = 0, $auto_status = 'none', $extra_opts = array() ) {
		$job_id = 'job_' . time() . '_' . wp_rand( 1000, 9999 );
		$jobs   = get_option( 'sca_sync_jobs', array() );
		if ( ! is_array( $jobs ) ) {
			$jobs = array();
		}

		if ( count( $jobs ) > 12 ) {
			$jobs = array_slice( $jobs, -12, 12, true );
		}

		$jobs[ $job_id ] = array(
			'status'            => 'pending',
			'created_at'        => time(),
			'post_id'           => absint( $post_id ),
			'auto_status'       => sanitize_key( $auto_status ),
			'merge_mode'        => isset( $extra_opts['merge_mode'] ) && 'append_only' === $extra_opts['merge_mode'] ? 'append_only' : 'merge_styled',
			'update_seo_meta'   => ! empty( $extra_opts['update_seo_meta'] ),
			'update_short_desc' => ! empty( $extra_opts['update_short_desc'] ),
			'payload'           => $payload,
		);

		update_option( 'sca_sync_jobs', $jobs, false );

		return array(
			'queued'    => true,
			'job_id'    => $job_id,
			'sync_live' => self::is_app_sync_live(),
		);
	}

	public static function generate_paragraphs( $payload, $post_id = 0, $auto_status = 'none', $extra_opts = array() ) {
		$api_url     = trim( (string) get_option( 'sca_api_url', SCA_DEFAULT_API_URL ) );
		$unified_key = sca_get_unified_key();
		$store_name  = trim( (string) get_option( 'sca_store_name', get_bloginfo( 'name' ) ) );
		$output_mode = isset( $payload['output_mode'] ) && 'pure_paragraphs' === $payload['output_mode']
			? 'pure_paragraphs'
			: 'tiroojh_merged';

		$body = array(
			'site_url'         => home_url(),
			'post_id'          => absint( $post_id ),
			'url'              => isset( $payload['url'] ) ? (string) $payload['url'] : '',
			'title'            => isset( $payload['title'] ) ? (string) $payload['title'] : '',
			'keywords'         => isset( $payload['keywords'] ) ? (array) $payload['keywords'] : array(),
			'existing_content' => isset( $payload['existing_content'] ) ? (string) $payload['existing_content'] : '',
			'instruction'      => isset( $payload['instruction'] ) ? (string) $payload['instruction'] : '',
			'paragraph_count'  => ( isset( $payload['paragraph_count'] ) && 2 === (int) $payload['paragraph_count'] ) ? 2 : 3,
			'content_type'     => isset( $payload['content_type'] ) ? (string) $payload['content_type'] : 'product',
			'output_mode'      => $output_mode,
			'store_name'       => ! empty( $payload['store_name'] ) ? (string) $payload['store_name'] : $store_name,
		);

		// Fast path: if App is actively connected via Reverse-Sync Queue (preview mode), queue immediately!
		if ( self::is_app_sync_live() && false !== strpos( $api_url, 'ais-dev-' ) ) {
			return self::enqueue_sync_job( $body, $post_id, $auto_status, $extra_opts );
		}

		// Try Direct Bridge request (works instantly when App is deployed publicly).
		if ( ! empty( $api_url ) && wp_http_validate_url( $api_url ) ) {
			$response = wp_remote_post( $api_url, array(
				'timeout'     => 45,
				'redirection' => 0,
				'httpversion' => '1.1',
				'user-agent'  => self::get_safe_user_agent(),
				'headers'     => array(
					'Content-Type'   => 'application/json; charset=utf-8',
					'Accept'         => 'application/json',
					'X-SCA-Sync-Key' => $unified_key,
					'Authorization'  => 'Bearer ' . $unified_key,
				),
				'body'        => wp_json_encode( $body ),
			) );

			if ( ! is_wp_error( $response ) ) {
				$status_code = wp_remote_retrieve_response_code( $response );
				$raw_body    = wp_remote_retrieve_body( $response );
				$decoded     = json_decode( $raw_body, true );

				if ( 200 === (int) $status_code && is_array( $decoded ) && ! empty( $decoded['html'] ) ) {
					$res_mode   = isset( $decoded['outputMode'] ) && 'pure_paragraphs' === $decoded['outputMode'] ? 'pure_paragraphs' : $output_mode;
					$clean_html = SCA_Sanitizer::clean_html_source( (string) $decoded['html'], $res_mode );
					if ( '' !== trim( $clean_html ) ) {
						$raw_short = isset( $decoded['shortDescriptionHtml'] ) ? (string) $decoded['shortDescriptionHtml'] : '';
						return array(
							'queued'               => false,
							'output_mode'          => $res_mode,
							'html'                 => $clean_html,
							'zwnj_count'           => SCA_Sanitizer::count_zwnj( $clean_html ),
							'word_count'           => isset( $decoded['wordCount'] ) ? absint( $decoded['wordCount'] ) : count( preg_split( '/\\s+/u', wp_strip_all_tags( $clean_html ), -1, PREG_SPLIT_NO_EMPTY ) ),
							'novelty'              => isset( $decoded['noveltyScore'] ) ? (float) $decoded['noveltyScore'] : 100,
							'keywordsUsed'         => isset( $decoded['keywordsUsed'] ) ? (array) $decoded['keywordsUsed'] : array(),
							'metaDescription'      => isset( $decoded['metaDescription'] ) ? SCA_Sanitizer::remove_zwnj( (string) $decoded['metaDescription'] ) : '',
							'englishName'          => isset( $decoded['englishName'] ) ? sanitize_text_field( (string) $decoded['englishName'] ) : '',
							'shortDescriptionHtml' => '' !== trim( $raw_short ) ? SCA_Sanitizer::clean_html_source( $raw_short, 'tiroojh_merged' ) : '',
							'mainKeywords'         => isset( $decoded['mainKeywords'] ) ? (array) $decoded['mainKeywords'] : array(),
							'secondaryKeywords'    => isset( $decoded['secondaryKeywords'] ) ? (array) $decoded['secondaryKeywords'] : array(),
						);
					}
				}

				if ( 401 === (int) $status_code && is_array( $decoded ) && ! empty( $decoded['error'] ) ) {
					return new WP_Error( 'sca_key_mismatch', sanitize_text_field( $decoded['error'] ) );
				}

				if ( 403 === (int) $status_code || ( $status_code >= 300 && $status_code < 400 ) ) {
					return self::enqueue_sync_job( $body, $post_id, $auto_status, $extra_opts );
				}

				if ( is_array( $decoded ) && ! empty( $decoded['error'] ) ) {
					return new WP_Error( 'sca_api_error', sanitize_text_field( $decoded['error'] ) );
				}
			}
		}

		return self::enqueue_sync_job( $body, $post_id, $auto_status, $extra_opts );
	}

	public static function test_connection( $override_api_url = '', $override_key = '' ) {
		if ( self::is_app_sync_live() ) {
			$ago = time() - (int) get_option( 'sca_last_app_heartbeat', 0 );
			return array(
				'ok'      => true,
				'mode'    => 'live_sync',
				'message' => 'اتصال زنده با اپلیکیشن از طریق کلید واحد برقرار است (آخرین همگام‌سازی ' . $ago . ' ثانیه پیش). اکنون می‌توانید مستقیماً از همین پیشخوان محتوا تولید و منتشر کنید.',
			);
		}

		$api_url     = trim( '' !== $override_api_url ? $override_api_url : (string) get_option( 'sca_api_url', SCA_DEFAULT_API_URL ) );
		$unified_key = trim( '' !== $override_key ? $override_key : sca_get_unified_key() );
		$health_url  = preg_replace( '#/generate/?$#', '/health', $api_url );

		$response = wp_remote_get( $health_url, array(
			'timeout'     => 10,
			'redirection' => 0,
			'httpversion' => '1.1',
			'user-agent'  => self::get_safe_user_agent(),
			'headers'     => array(
				'Accept'         => 'application/json',
				'X-SCA-Sync-Key' => $unified_key,
			),
		) );

		if ( ! is_wp_error( $response ) ) {
			$code = wp_remote_retrieve_response_code( $response );
			$data = json_decode( wp_remote_retrieve_body( $response ), true );
			if ( 200 === (int) $code && is_array( $data ) && ! empty( $data['ok'] ) ) {
				return array(
					'ok'      => true,
					'mode'    => 'direct_bridge',
					'message' => 'اتصال مستقیم به سرور عمومی اپلیکیشن برقرار است.',
				);
			}
		}

		return new WP_Error(
			'sca_waiting_pair',
			'در انتظار همگام‌سازی اپلیکیشن: مطمئن شوید آدرس سایت (' . home_url() . ') و همین «کلید اتصال واحد» را در نوار بالای اپلیکیشن وارد کرده و دکمه «اتصال و همگام‌سازی» را زده‌اید.'
		);
	}
}
`;

  const adminPhp = `<?php
if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Class SCA_Admin
 * RTL Persian WordPress Admin Dashboard v2.0.0:
 * - Merged Tiroojh SEO visual template + 2/3 complementary SEO paragraphs (append-only, never edits existing content)
 * - Category browser for WooCommerce products & blog posts
 * - Non-destructive Yoast/RankMath meta description, English Name & optional Short Description sync
 * - Unified Single-Key Reverse-Sync (zero 403 errors) + Publish / Draft / Keep upload
 */
class SCA_Admin {

	public function init() {
		add_action( 'admin_menu', array( $this, 'register_menu' ) );
		add_action( 'add_meta_boxes', array( $this, 'register_meta_box' ) );
		add_action( 'admin_enqueue_scripts', array( $this, 'enqueue_assets' ) );

		add_action( 'wp_ajax_sca_extract_url', array( $this, 'ajax_extract_url' ) );
		add_action( 'wp_ajax_sca_generate_content', array( $this, 'ajax_generate_content' ) );
		add_action( 'wp_ajax_sca_check_job', array( $this, 'ajax_check_job' ) );
		add_action( 'wp_ajax_sca_append_content', array( $this, 'ajax_append_content' ) );
		add_action( 'wp_ajax_sca_restore_backup', array( $this, 'ajax_restore_backup' ) );
		add_action( 'wp_ajax_sca_test_connection', array( $this, 'ajax_test_connection' ) );
		add_action( 'wp_ajax_sca_get_category_items', array( $this, 'ajax_get_category_items' ) );
	}

	public function register_menu() {
		add_menu_page(
			'تکمیل محتوای سئو + تیروژ',
			'تکمیل محتوای سئو',
			'edit_posts',
			'seo-content-appender',
			array( $this, 'render_admin_page' ),
			'dashicons-edit-page',
			26
		);
	}

	public function register_meta_box() {
		$screens = array( 'post', 'product', 'page' );
		foreach ( $screens as $screen ) {
			add_meta_box(
				'sca_post_appender_box',
				'تکمیل محتوای سئو + قالب تیروژ (بدون ویرایش متن قبلی)',
				array( $this, 'render_meta_box' ),
				$screen,
				'normal',
				'default'
			);
		}
	}

	public function enqueue_assets( $hook ) {
		if ( false === strpos( $hook, 'seo-content-appender' ) && 'post.php' !== $hook && 'post-new.php' !== $hook ) {
			return;
		}
		wp_enqueue_script( 'jquery' );
	}

	/**
	 * Strictly appends sanitized HTML to the end of existing post_content without editing or deleting anything.
	 * Preserves inline SVG icons and responsive CSS Grid styles when output_mode is tiroojh_merged.
	 */
	public static function append_content_to_post( $post_id, $html, $target_status = 'keep', $is_sync_api = false, $options = array() ) {
		$post_id = absint( $post_id );
		$post    = get_post( $post_id );

		if ( ! ( $post instanceof WP_Post ) ) {
			return new WP_Error( 'sca_missing_post', 'نوشته یا محصول برای افزودن محتوا یافت نشد.' );
		}
		if ( ! $is_sync_api && ! current_user_can( 'edit_post', $post_id ) ) {
			return new WP_Error( 'sca_forbidden', 'شما دسترسی ویرایش این محتوا را ندارید.' );
		}

		$output_mode = ( isset( $options['output_mode'] ) && 'pure_paragraphs' === $options['output_mode'] )
			? 'pure_paragraphs'
			: 'tiroojh_merged';
		$merge_mode  = ( isset( $options['merge_mode'] ) && 'append_only' === $options['merge_mode'] )
			? 'append_only'
			: 'merge_styled';

		$clean_new = SCA_Sanitizer::clean_html_source( $html, $output_mode );
		if ( '' === $clean_new ) {
			return new WP_Error( 'sca_empty_append', 'محتوای جدیدی برای افزودن وجود ندارد.' );
		}

		$existing_raw = (string) $post->post_content;

		// Save a one-time untouched snapshot of the original post_content for 1-click rollback safety
		if ( '' !== trim( $existing_raw ) && '' === (string) get_post_meta( $post_id, '_sca_backup_content', true ) ) {
			update_post_meta( $post_id, '_sca_backup_content', $existing_raw );
			update_post_meta( $post_id, '_sca_backup_time', current_time( 'mysql' ) );
		}

		if ( 'tiroojh_merged' === $output_mode && 'merge_styled' === $merge_mode && '' !== trim( $existing_raw ) ) {
			if ( false === strpos( $existing_raw, 'sca-tiroojh-existing' ) ) {
				$framed_existing = '<div class="sca-tiroojh-wrap sca-tiroojh-existing" dir="rtl" style="border: 1.5px solid #dc143c; border-radius: 14px; padding: 16px 14px; margin: 14px 0; background-color: #ffffff; box-sizing: border-box;">' . "\\n" . $existing_raw . "\\n" . '</div>';
				$updated_body    = $framed_existing . "\\n\\n" . $clean_new;
			} else {
				$updated_body = $existing_raw . "\\n\\n" . $clean_new;
			}
		} else {
			$separator    = ( '' !== trim( $existing_raw ) ) ? "\\n\\n" : '';
			$updated_body = $existing_raw . $separator . $clean_new;
		}

		$update_args = array(
			'ID'           => $post_id,
			'post_content' => wp_slash( $updated_body ),
		);

		if ( 'publish' === $target_status || 'draft' === $target_status ) {
			$update_args['post_status'] = $target_status;
		}

		// Optional WooCommerce short description update (only if explicitly enabled)
		if ( ! empty( $options['update_short_desc'] ) && ! empty( $options['short_description'] ) ) {
			$clean_short = SCA_Sanitizer::clean_html_source( (string) $options['short_description'], 'tiroojh_merged' );
			if ( '' !== $clean_short ) {
				$update_args['post_excerpt'] = wp_slash( $clean_short );
			}
		}

		// Since $clean_new is already strictly sanitized via SCA_Sanitizer (allowing safe SVGs & Grid CSS),
		// temporarily bypass WordPress default kses filter during wp_update_post so inline SVGs are not stripped.
		$had_kses = ( 'tiroojh_merged' === $output_mode && function_exists( 'kses_remove_filters' ) );
		if ( $had_kses ) {
			kses_remove_filters();
		}

		$updated_id = wp_update_post( $update_args, true );

		if ( $had_kses && function_exists( 'kses_init_filters' ) ) {
			kses_init_filters();
		}

		if ( is_wp_error( $updated_id ) ) {
			return $updated_id;
		}

		// Optional SEO Meta & English Name sync (Yoast + RankMath + Custom Field)
		$meta_updated = false;
		if ( ! empty( $options['update_seo_meta'] ) ) {
			if ( ! empty( $options['meta_description'] ) ) {
				$clean_meta = SCA_Sanitizer::remove_zwnj( sanitize_text_field( (string) $options['meta_description'] ) );
				update_post_meta( $post_id, '_yoast_wpseo_metadesc', $clean_meta );
				update_post_meta( $post_id, 'rank_math_description', $clean_meta );
				update_post_meta( $post_id, '_rank_math_description', $clean_meta );
				$meta_updated = true;
			}
			if ( ! empty( $options['english_name'] ) ) {
				update_post_meta( $post_id, 'english_name', sanitize_text_field( (string) $options['english_name'] ) );
				$meta_updated = true;
			}
			if ( ! empty( $options['focus_keyword'] ) ) {
				$fk = SCA_Sanitizer::remove_zwnj( sanitize_text_field( (string) $options['focus_keyword'] ) );
				if ( '' === trim( (string) get_post_meta( $post_id, '_yoast_wpseo_focuskw', true ) ) ) {
					update_post_meta( $post_id, '_yoast_wpseo_focuskw', $fk );
				}
				if ( '' === trim( (string) get_post_meta( $post_id, 'rank_math_focus_keyword', true ) ) ) {
					update_post_meta( $post_id, 'rank_math_focus_keyword', $fk );
				}
			}
		}

		$final_post   = get_post( $post_id );
		$final_status = ( $final_post instanceof WP_Post ) ? $final_post->post_status : $target_status;

		$history = get_option( 'sca_history', array() );
		if ( ! is_array( $history ) ) {
			$history = array();
		}
		array_unshift( $history, array(
			'post_id'     => $post_id,
			'title'       => get_the_title( $post_id ),
			'url'         => get_permalink( $post_id ),
			'post_type'   => $post->post_type,
			'post_status' => $final_status,
			'output_mode' => $output_mode,
			'word_count'  => count( preg_split( '/\\s+/u', wp_strip_all_tags( $clean_new ), -1, PREG_SPLIT_NO_EMPTY ) ),
			'date'        => current_time( 'mysql' ),
		) );
		update_option( 'sca_history', array_slice( $history, 0, 40 ) );

		return array(
			'post_id'      => $post_id,
			'post_status'  => $final_status,
			'meta_updated' => $meta_updated,
			'permalink'    => get_permalink( $post_id ),
			'edit_link'    => admin_url( 'post.php?post=' . $post_id . '&action=edit' ),
			'appended'     => $clean_new,
		);
	}

	public function ajax_get_category_items() {
		check_ajax_referer( 'sca_nonce', 'nonce' );
		if ( ! current_user_can( 'edit_posts' ) ) {
			wp_send_json_error( array( 'message' => 'دسترسی غیرمجاز.' ) );
		}

		$taxonomy = isset( $_POST['taxonomy'] ) ? sanitize_key( wp_unslash( $_POST['taxonomy'] ) ) : 'product_cat';
		$term_id  = isset( $_POST['term_id'] ) ? absint( $_POST['term_id'] ) : 0;

		if ( ! in_array( $taxonomy, array( 'product_cat', 'category' ), true ) ) {
			$taxonomy = 'category';
		}

		$post_type = ( 'product_cat' === $taxonomy ) ? 'product' : 'post';

		$args = array(
			'post_type'      => $post_type,
			'posts_per_page' => 40,
			'post_status'    => array( 'publish', 'draft', 'pending' ),
			'orderby'        => 'date',
			'order'          => 'DESC',
		);

		if ( $term_id > 0 && taxonomy_exists( $taxonomy ) ) {
			$args['tax_query'] = array(
				array(
					'taxonomy' => $taxonomy,
					'field'    => 'term_id',
					'terms'    => $term_id,
				),
			);
		}

		$query = new WP_Query( $args );
		$items = array();
		if ( $query->have_posts() ) {
			while ( $query->have_posts() ) {
				$query->the_post();
				$pid        = get_the_ID();
				$plain_body = trim( wp_strip_all_tags( strip_shortcodes( get_post_field( 'post_content', $pid ) ) ) );
				$wc         = '' !== $plain_body ? count( preg_split( '/\\s+/u', $plain_body, -1, PREG_SPLIT_NO_EMPTY ) ) : 0;
				$items[]    = array(
					'id'         => $pid,
					'title'      => html_entity_decode( get_the_title( $pid ), ENT_QUOTES, 'UTF-8' ),
					'status'     => get_post_status( $pid ),
					'url'        => get_permalink( $pid ),
					'word_count' => $wc,
					'thumb'      => get_the_post_thumbnail_url( $pid, 'thumbnail' ) ? get_the_post_thumbnail_url( $pid, 'thumbnail' ) : '',
				);
			}
			wp_reset_postdata();
		}

		wp_send_json_success( array( 'items' => $items ) );
	}

	public function ajax_extract_url() {
		check_ajax_referer( 'sca_nonce', 'nonce' );
		if ( ! current_user_can( 'edit_posts' ) ) {
			wp_send_json_error( array( 'message' => 'دسترسی غیرمجاز.' ) );
		}
		$url  = isset( $_POST['url'] ) ? esc_url_raw( wp_unslash( $_POST['url'] ) ) : '';
		$data = SCA_Extractor::extract_from_url( $url );
		if ( is_wp_error( $data ) ) {
			wp_send_json_error( array( 'message' => $data->get_error_message() ) );
		}
		wp_send_json_success( $data );
	}

	public function ajax_generate_content() {
		check_ajax_referer( 'sca_nonce', 'nonce' );
		if ( ! current_user_can( 'edit_posts' ) ) {
			wp_send_json_error( array( 'message' => 'دسترسی غیرمجاز.' ) );
		}

		$extra_kw = isset( $_POST['extra_keywords'] ) ? sanitize_text_field( wp_unslash( $_POST['extra_keywords'] ) ) : '';
		$keywords = isset( $_POST['keywords'] ) ? array_map( 'sanitize_text_field', (array) wp_unslash( $_POST['keywords'] ) ) : array();
		if ( '' !== $extra_kw ) {
			foreach ( explode( ',', $extra_kw ) as $k ) {
				$k = trim( $k );
				if ( '' !== $k ) {
					$keywords[] = $k;
				}
			}
		}

		$post_id     = isset( $_POST['post_id'] ) ? absint( $_POST['post_id'] ) : 0;
		$auto_status = isset( $_POST['auto_upload_status'] ) ? sanitize_key( wp_unslash( $_POST['auto_upload_status'] ) ) : 'none';
		$output_mode = isset( $_POST['output_mode'] ) ? sanitize_key( wp_unslash( $_POST['output_mode'] ) ) : 'tiroojh_merged';
		$merge_mode  = isset( $_POST['merge_mode'] ) ? sanitize_key( wp_unslash( $_POST['merge_mode'] ) ) : 'merge_styled';
		$store_name  = isset( $_POST['store_name'] ) ? sanitize_text_field( wp_unslash( $_POST['store_name'] ) ) : (string) get_option( 'sca_store_name', get_bloginfo( 'name' ) );

		$extra_opts = array(
			'merge_mode'        => 'append_only' === $merge_mode ? 'append_only' : 'merge_styled',
			'update_seo_meta'   => ! empty( $_POST['update_seo_meta'] ),
			'update_short_desc' => ! empty( $_POST['update_short_desc'] ),
		);

		$payload = array(
			'post_id'          => $post_id,
			'url'              => isset( $_POST['url'] ) ? esc_url_raw( wp_unslash( $_POST['url'] ) ) : '',
			'title'            => isset( $_POST['title'] ) ? sanitize_text_field( wp_unslash( $_POST['title'] ) ) : '',
			'keywords'         => array_values( array_unique( $keywords ) ),
			'existing_content' => isset( $_POST['existing_content'] ) ? wp_kses_post( wp_unslash( $_POST['existing_content'] ) ) : '',
			'instruction'      => isset( $_POST['instruction'] ) ? sanitize_textarea_field( wp_unslash( $_POST['instruction'] ) ) : '',
			'paragraph_count'  => isset( $_POST['paragraph_count'] ) ? absint( $_POST['paragraph_count'] ) : 3,
			'content_type'     => isset( $_POST['content_type'] ) ? sanitize_key( wp_unslash( $_POST['content_type'] ) ) : 'product',
			'output_mode'      => $output_mode,
			'store_name'       => $store_name,
		);

		$result = SCA_API_Client::generate_paragraphs( $payload, $post_id, $auto_status, $extra_opts );
		if ( is_wp_error( $result ) ) {
			wp_send_json_error( array( 'message' => $result->get_error_message() ) );
		}

		if ( empty( $result['queued'] ) && $post_id > 0 && in_array( $auto_status, array( 'publish', 'draft', 'keep' ), true ) ) {
			$upload_opts = array(
				'output_mode'       => isset( $result['output_mode'] ) ? $result['output_mode'] : $output_mode,
				'merge_mode'        => $extra_opts['merge_mode'],
				'meta_description'  => isset( $result['metaDescription'] ) ? $result['metaDescription'] : '',
				'english_name'      => isset( $result['englishName'] ) ? $result['englishName'] : '',
				'focus_keyword'     => ! empty( $result['mainKeywords'][0] ) ? (string) $result['mainKeywords'][0] : '',
				'short_description' => isset( $result['shortDescriptionHtml'] ) ? $result['shortDescriptionHtml'] : '',
				'update_seo_meta'   => $extra_opts['update_seo_meta'],
				'update_short_desc' => $extra_opts['update_short_desc'],
			);
			$uploaded = self::append_content_to_post( $post_id, $result['html'], $auto_status, false, $upload_opts );
			if ( is_wp_error( $uploaded ) ) {
				wp_send_json_error( array( 'message' => $uploaded->get_error_message() ) );
			}
			$result['auto_uploaded'] = $uploaded;
		}

		wp_send_json_success( $result );
	}

	public function ajax_check_job() {
		check_ajax_referer( 'sca_nonce', 'nonce' );
		if ( ! current_user_can( 'edit_posts' ) ) {
			wp_send_json_error( array( 'message' => 'دسترسی غیرمجاز.' ) );
		}

		$job_id = isset( $_POST['job_id'] ) ? sanitize_text_field( wp_unslash( $_POST['job_id'] ) ) : '';
		$jobs   = get_option( 'sca_sync_jobs', array() );

		if ( ! is_array( $jobs ) || ! isset( $jobs[ $job_id ] ) ) {
			wp_send_json_error( array( 'message' => 'درخواست مورد نظر منقضی شده است.' ) );
		}

		$job = $jobs[ $job_id ];
		if ( 'completed' === $job['status'] ) {
			wp_send_json_success( array(
				'status' => 'completed',
				'data'   => $job['result'],
			) );
		}

		if ( 'failed' === $job['status'] ) {
			wp_send_json_error( array(
				'message' => ! empty( $job['error'] ) ? $job['error'] : 'خطا در تولید محتوا در اپلیکیشن.',
			) );
		}

		wp_send_json_success( array(
			'status'    => $job['status'],
			'sync_live' => SCA_API_Client::is_app_sync_live(),
		) );
	}

	public function ajax_append_content() {
		check_ajax_referer( 'sca_nonce', 'nonce' );
		$post_id     = isset( $_POST['post_id'] ) ? absint( $_POST['post_id'] ) : 0;
		$html        = isset( $_POST['html'] ) ? (string) wp_unslash( $_POST['html'] ) : '';
		$post_status = isset( $_POST['post_status'] ) ? sanitize_key( wp_unslash( $_POST['post_status'] ) ) : 'keep';
		$output_mode = isset( $_POST['output_mode'] ) ? sanitize_key( wp_unslash( $_POST['output_mode'] ) ) : 'tiroojh_merged';
		$merge_mode  = isset( $_POST['merge_mode'] ) ? sanitize_key( wp_unslash( $_POST['merge_mode'] ) ) : 'merge_styled';

		if ( ! in_array( $post_status, array( 'publish', 'draft', 'keep' ), true ) ) {
			$post_status = 'keep';
		}

		$options = array(
			'output_mode'       => $output_mode,
			'merge_mode'        => 'append_only' === $merge_mode ? 'append_only' : 'merge_styled',
			'meta_description'  => isset( $_POST['meta_description'] ) ? sanitize_text_field( wp_unslash( $_POST['meta_description'] ) ) : '',
			'english_name'      => isset( $_POST['english_name'] ) ? sanitize_text_field( wp_unslash( $_POST['english_name'] ) ) : '',
			'focus_keyword'     => isset( $_POST['focus_keyword'] ) ? sanitize_text_field( wp_unslash( $_POST['focus_keyword'] ) ) : '',
			'short_description' => isset( $_POST['short_description'] ) ? (string) wp_unslash( $_POST['short_description'] ) : '',
			'update_seo_meta'   => ! empty( $_POST['update_seo_meta'] ),
			'update_short_desc' => ! empty( $_POST['update_short_desc'] ),
		);

		$result = self::append_content_to_post( $post_id, $html, $post_status, false, $options );
		if ( is_wp_error( $result ) ) {
			wp_send_json_error( array( 'message' => $result->get_error_message() ) );
		}
		wp_send_json_success( $result );
	}

	public function ajax_restore_backup() {
		check_ajax_referer( 'sca_nonce', 'nonce' );
		$post_id = isset( $_POST['post_id'] ) ? absint( $_POST['post_id'] ) : 0;
		if ( ! $post_id || ! current_user_can( 'edit_post', $post_id ) ) {
			wp_send_json_error( array( 'message' => 'دسترسی غیرمجاز یا شناسه نامعتبر.' ) );
		}
		$backup = get_post_meta( $post_id, '_sca_backup_content', true );
		if ( ! is_string( $backup ) || '' === $backup ) {
			wp_send_json_error( array( 'message' => 'نسخه پشتیبان قبلی برای این صفحه یافت نشد.' ) );
		}
		$had_kses = function_exists( 'kses_remove_filters' );
		if ( $had_kses ) {
			kses_remove_filters();
		}
		$updated = wp_update_post( array(
			'ID'           => $post_id,
			'post_content' => wp_slash( $backup ),
		), true );
		if ( $had_kses && function_exists( 'kses_init_filters' ) ) {
			kses_init_filters();
		}
		if ( is_wp_error( $updated ) ) {
			wp_send_json_error( array( 'message' => $updated->get_error_message() ) );
		}
		wp_send_json_success( array( 'message' => 'محتوای اصلی صفحه با موفقیت به حالت قبل از ادغام بازگردانی شد.' ) );
	}

	public function ajax_test_connection() {
		check_ajax_referer( 'sca_nonce', 'nonce' );
		if ( ! current_user_can( 'manage_options' ) ) {
			wp_send_json_error( array( 'message' => 'دسترسی غیرمجاز.' ) );
		}

		$override_url = isset( $_POST['api_url'] ) ? esc_url_raw( wp_unslash( $_POST['api_url'] ) ) : '';
		$override_key = isset( $_POST['unified_key'] ) ? sanitize_text_field( wp_unslash( $_POST['unified_key'] ) ) : '';

		$res = SCA_API_Client::test_connection( $override_url, $override_key );
		if ( is_wp_error( $res ) ) {
			wp_send_json_error( array( 'message' => $res->get_error_message() ) );
		}
		wp_send_json_success( $res );
	}

	public function render_meta_box( $post ) {
		$permalink = get_permalink( $post->ID );
		?>
		<div dir="rtl" style="padding: 8px 0;">
			<p style="margin-top:0;color:#475569;">
				برای تحلیل عنوان، کلمات کلیدی و متن فعلی و افزودن ۲ یا ۳ پاراگراف تکمیلی + قالب سئویی تیروژ به انتهای محتوا (بدون ویرایش متن قبلی):
			</p>
			<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
				<input type="text" readonly value="<?php echo esc_attr( $permalink ); ?>" style="flex:1;min-width:240px;direction:ltr;text-align:left;" class="regular-text" />
				<a class="button button-primary" href="<?php echo esc_url( admin_url( 'admin.php?page=seo-content-appender&prefill_url=' . rawurlencode( $permalink ) ) ); ?>">
					باز کردن در تکمیل‌کننده محتوا
				</a>
			</div>
		</div>
		<?php
	}

	public function render_admin_page() {
		if ( isset( $_POST['sca_save_settings'] ) && check_admin_referer( 'sca_settings_action', 'sca_settings_nonce' ) ) {
			if ( current_user_can( 'manage_options' ) ) {
				$new_unified_key = trim( sanitize_text_field( wp_unslash( $_POST['sca_unified_key'] ?? '' ) ) );
				if ( '' !== $new_unified_key ) {
					update_option( 'sca_sync_secret', $new_unified_key );
				}
				update_option( 'sca_api_url', esc_url_raw( wp_unslash( $_POST['sca_api_url'] ?? SCA_DEFAULT_API_URL ) ) );
				update_option( 'sca_default_paragraphs', ( isset( $_POST['sca_default_paragraphs'] ) && 2 === (int) $_POST['sca_default_paragraphs'] ) ? 2 : 3 );
				$def_mode = sanitize_key( wp_unslash( $_POST['sca_default_output_mode'] ?? 'tiroojh_merged' ) );
				if ( in_array( $def_mode, array( 'tiroojh_merged', 'pure_paragraphs' ), true ) ) {
					update_option( 'sca_default_output_mode', $def_mode );
				}
				$def_merge = sanitize_key( wp_unslash( $_POST['sca_default_merge_mode'] ?? 'merge_styled' ) );
				if ( in_array( $def_merge, array( 'merge_styled', 'append_only' ), true ) ) {
					update_option( 'sca_default_merge_mode', $def_merge );
				}
				update_option( 'sca_store_name', sanitize_text_field( wp_unslash( $_POST['sca_store_name'] ?? '' ) ) );
				$def_st = sanitize_key( wp_unslash( $_POST['sca_default_status'] ?? 'draft' ) );
				if ( in_array( $def_st, array( 'publish', 'draft', 'keep' ), true ) ) {
					update_option( 'sca_default_status', $def_st );
				}
				echo '<div class="notice notice-success is-dismissible"><p>کلید اتصال واحد و تنظیمات نسخه ۲.۱.۰ ذخیره شد.</p></div>';
			}
		}

		$active_tab  = isset( $_GET['tab'] ) ? sanitize_key( wp_unslash( $_GET['tab'] ) ) : 'appender';
		$prefill_url = isset( $_GET['prefill_url'] ) ? esc_url_raw( wp_unslash( $_GET['prefill_url'] ) ) : '';
		$unified_key = sca_get_unified_key();
		$api_url     = get_option( 'sca_api_url', SCA_DEFAULT_API_URL );
		$def_para    = (int) get_option( 'sca_default_paragraphs', 3 );
		$def_mode    = get_option( 'sca_default_output_mode', 'tiroojh_merged' );
		$def_merge   = get_option( 'sca_default_merge_mode', 'merge_styled' );
		$store_name  = get_option( 'sca_store_name', get_bloginfo( 'name' ) );
		$def_status  = get_option( 'sca_default_status', 'draft' );
		$sync_live   = SCA_API_Client::is_app_sync_live();
		$history     = get_option( 'sca_history', array() );
		$nonce       = wp_create_nonce( 'sca_nonce' );

		$product_cats = taxonomy_exists( 'product_cat' ) ? get_terms( array( 'taxonomy' => 'product_cat', 'hide_empty' => false ) ) : array();
		$post_cats    = taxonomy_exists( 'category' ) ? get_terms( array( 'taxonomy' => 'category', 'hide_empty' => false ) ) : array();
		?>
		<div class="wrap sca-wrap" dir="rtl">
			<style>
				.sca-wrap { max-width: 1080px; margin-top: 20px; font-family: Tahoma, Vazirmatn, sans-serif; }
				.sca-card { background: #fff; border: 1px solid #e2e8f0; border-radius: 10px; padding: 20px; margin-top: 16px; }
				.sca-row { display: flex; gap: 12px; align-items: center; flex-wrap: wrap; }
				.sca-label { display: block; font-weight: 600; margin-bottom: 6px; color: #0f172a; }
				.sca-input { width: 100%; padding: 8px 12px; border: 1px solid #cbd5e1; border-radius: 6px; }
				.sca-meta-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); gap: 12px; margin: 14px 0; padding: 12px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; }
				.sca-preview-box { background: #ffffff; border: 1px solid #cbd5e1; border-radius: 8px; padding: 16px; margin-top: 12px; line-height: 1.9; max-height: 540px; overflow-y: auto; }
				.sca-seo-meta-box { background: #fff8f9; border: 1px solid #f5c2cc; border-radius: 8px; padding: 12px 14px; margin-top: 12px; font-size: 13px; line-height: 1.8; }
				.sca-code { width: 100%; font-family: Consolas, monospace; direction: ltr; text-align: left; background: #0f172a; color: #e2e8f0; padding: 12px; border-radius: 6px; }
				.sca-status { margin-top: 10px; padding: 10px 14px; border-radius: 6px; display: none; line-height: 1.8; }
				.sca-status.ok { background: #f0fdf4; border: 1px solid #bbf7d0; color: #166534; }
				.sca-status.err { background: #fef2f2; border: 1px solid #fecaca; color: #991b1b; }
				.sca-sync-banner { margin-top: 12px; padding: 10px 14px; border-radius: 8px; font-size: 13px; }
				.sca-sync-banner.live { background: #f0fdf4; border: 1px solid #bbf7d0; color: #166534; }
				.sca-sync-banner.wait { background: #fffbeb; border: 1px solid #fde68a; color: #92400e; }
				.sca-cat-item { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 10px 12px; border: 1px solid #e2e8f0; border-radius: 8px; margin-bottom: 8px; background: #fff; }
				.sca-cat-thumb { width: 44px; height: 44px; object-fit: cover; border-radius: 6px; background: #f1f5f9; flex-shrink: 0; }
			</style>

			<h1>تکمیل محتوای سئو وردپرس + قالب تیروژ (نسخه <?php echo esc_html( SCA_VERSION ); ?>)</h1>

			<div class="sca-sync-banner <?php echo $sync_live ? 'live' : 'wait'; ?>">
				<?php if ( $sync_live ) : ?>
					<strong>متصل به اپلیکیشن با کلید واحد:</strong> همگام‌سازی زنده برقرار است؛ محتوای قبلی هرگز ویرایش نمی‌شود و بسته جدید (پاراگراف‌های تکمیلی + قالب سئویی تیروژ) به انتهای صفحه اضافه می‌شود.
				<?php else : ?>
					<strong>راهنمای اتصال یکباره:</strong> «کلید اتصال واحد» موجود در تب تنظیمات را همراه با آدرس سایتتان (<code><?php echo esc_html( home_url() ); ?></code>) در نوار بالای اپلیکیشن ثبت و روی «اتصال و همگام‌سازی» بزنید.
				<?php endif; ?>
			</div>

			<h2 class="nav-tab-wrapper">
				<a href="?page=seo-content-appender&tab=appender" class="nav-tab <?php echo 'appender' === $active_tab ? 'nav-tab-active' : ''; ?>">افزودن و آپلود محتوا</a>
				<a href="?page=seo-content-appender&tab=browse" class="nav-tab <?php echo 'browse' === $active_tab ? 'nav-tab-active' : ''; ?>">مرور دسته‌بندی محصولات و مقالات</a>
				<a href="?page=seo-content-appender&tab=settings" class="nav-tab <?php echo 'settings' === $active_tab ? 'nav-tab-active' : ''; ?>">تنظیمات کلید واحد و قالب</a>
				<a href="?page=seo-content-appender&tab=history" class="nav-tab <?php echo 'history' === $active_tab ? 'nav-tab-active' : ''; ?>">تاریخچه آپلودها</a>
			</h2>

			<?php if ( 'browse' === $active_tab ) : ?>
				<div class="sca-card">
					<h3>انتخاب مستقیم محصول یا مقاله از دسته‌بندی‌های سایت</h3>
					<p class="description">دسته‌بندی مورد نظر را انتخاب کنید تا محصولات ووکامرس یا مقالات وبلاگ همراه با تعداد کلمات فعلی نمایش داده شوند و با یک کلیک به بخش تکمیل محتوا ارسال گردند.</p>

					<div class="sca-row" style="margin-top:12px;">
						<div>
							<label class="sca-label" for="sca-browse-tax">نوع محتوا</label>
							<select id="sca-browse-tax">
								<?php if ( taxonomy_exists( 'product_cat' ) ) : ?>
									<option value="product_cat">محصولات ووکامرس</option>
								<?php endif; ?>
								<option value="category">مقالات وبلاگ</option>
							</select>
						</div>
						<div style="flex:1;min-width:220px;">
							<label class="sca-label" for="sca-browse-term">دسته‌بندی</label>
							<select id="sca-browse-term" class="sca-input">
								<option value="0">همه دسته‌ها (۴۰ مورد آخر)</option>
								<?php if ( ! is_wp_error( $product_cats ) && ! empty( $product_cats ) ) : ?>
									<?php foreach ( $product_cats as $term ) : ?>
										<option data-tax="product_cat" value="<?php echo absint( $term->term_id ); ?>">
											<?php echo esc_html( $term->name ); ?> (<?php echo absint( $term->count ); ?>)
										</option>
									<?php endforeach; ?>
								<?php endif; ?>
								<?php if ( ! is_wp_error( $post_cats ) && ! empty( $post_cats ) ) : ?>
									<?php foreach ( $post_cats as $term ) : ?>
										<option data-tax="category" value="<?php echo absint( $term->term_id ); ?>">
											<?php echo esc_html( $term->name ); ?> (<?php echo absint( $term->count ); ?>)
										</option>
									<?php endforeach; ?>
								<?php endif; ?>
							</select>
						</div>
						<div style="align-self:flex-end;">
							<button type="button" id="sca-load-cat-btn" class="button button-primary">نمایش لیست</button>
						</div>
					</div>

					<div id="sca-browse-list" style="margin-top:16px;"></div>
				</div>
				<script>
				jQuery(function($){
					function filterTerms() {
						var tax = $('#sca-browse-tax').val();
						$('#sca-browse-term option').each(function(){
							var t = $(this).data('tax');
							if (!t) { $(this).show(); return; }
							if (t === tax) { $(this).show(); } else { $(this).hide(); }
						});
						$('#sca-browse-term').val('0');
					}
					$('#sca-browse-tax').on('change', filterTerms);
					filterTerms();

					function loadItems() {
						var tax = $('#sca-browse-tax').val();
						var termId = $('#sca-browse-term').val();
						var box = $('#sca-browse-list').html('<p>در حال دریافت لیست...</p>');
						$.post(ajaxurl, {
							action: 'sca_get_category_items',
							nonce: '<?php echo esc_js( $nonce ); ?>',
							taxonomy: tax,
							term_id: termId
						}, function(res){
							if (!res.success || !res.data.items || !res.data.items.length) {
								box.html('<p>موردی در این دسته‌بندی یافت نشد.</p>');
								return;
							}
							var html = '';
							res.data.items.forEach(function(item){
								var st = item.status === 'publish' ? 'منتشرشده' : 'پیش‌نویس';
								var openUrl = '<?php echo esc_js( admin_url( 'admin.php?page=seo-content-appender&prefill_url=' ) ); ?>' + encodeURIComponent(item.url);
								html += '<div class="sca-cat-item">'
									+ '<div style="display:flex;align-items:center;gap:12px;">'
									+ (item.thumb ? '<img class="sca-cat-thumb" src="' + item.thumb + '" />' : '<div class="sca-cat-thumb"></div>')
									+ '<div><strong>' + $('<div>').text(item.title).html() + '</strong>'
									+ '<div style="font-size:12px;color:#64748b;margin-top:2px;">وضعیت: ' + st + ' · محتوای فعلی: ' + item.word_count + ' کلمه</div></div>'
									+ '</div>'
									+ '<a class="button button-primary" href="' + openUrl + '">تکمیل محتوا</a>'
									+ '</div>';
							});
							box.html(html);
						});
					}
					$('#sca-load-cat-btn').on('click', loadItems);
					loadItems();
				});
				</script>

			<?php elseif ( 'settings' === $active_tab ) : ?>
				<div class="sca-card">
					<h3>اتصال یکپارچه با یک کلید واحد + تنظیمات قالب تیروژ</h3>
					<p class="description">
						دقیقاً همین یک کلید باید هم در این کادر و هم در نوار بالای اپلیکیشن وارد شود. اگر بسته جدید نسخه ۲.۱.۰ را دانلود کرده‌اید، کلید به‌صورت خودکار جفت شده است.
					</p>

					<form method="post">
						<?php wp_nonce_field( 'sca_settings_action', 'sca_settings_nonce' ); ?>
						<p>
							<label class="sca-label">آدرس این سایت وردپرسی</label>
							<input type="text" readonly class="sca-input" style="direction:ltr;text-align:left;background:#f8fafc;" value="<?php echo esc_attr( home_url() ); ?>" />
						</p>
						<p>
							<label class="sca-label" for="sca_unified_key">کلید اتصال واحد (Unified API Key)</label>
							<div class="sca-row">
								<input type="text" id="sca_unified_key" name="sca_unified_key" class="sca-input" style="flex:1;direction:ltr;text-align:left;font-family:Consolas,monospace;" value="<?php echo esc_attr( $unified_key ); ?>" required />
								<button type="button" id="sca-copy-sync-key" class="button">کپی کلید</button>
							</div>
						</p>
						<p>
							<label class="sca-label" for="sca_store_name">نام فروشگاه / برند (برای باکس جمع‌بندی و متادیسکریپشن)</label>
							<input type="text" id="sca_store_name" name="sca_store_name" class="sca-input" value="<?php echo esc_attr( $store_name ); ?>" placeholder="مثال: فروشگاه لوازم آرایشی تیروژ" />
						</p>
						<p>
							<label class="sca-label" for="sca_api_url">آدرس سرور اپلیکیشن (پیش‌فرض تنظیم‌شده)</label>
							<input type="url" id="sca_api_url" name="sca_api_url" class="sca-input" style="direction:ltr;text-align:left;" value="<?php echo esc_attr( $api_url ); ?>" />
						</p>
						<div class="sca-row">
							<p>
								<label class="sca-label" for="sca_default_output_mode">قالب پیش‌فرض خروجی</label>
								<select id="sca_default_output_mode" name="sca_default_output_mode">
									<option value="tiroojh_merged" <?php selected( $def_mode, 'tiroojh_merged' ); ?>>قالب یکپارچه تیروژ + پاراگراف‌های تکمیلی</option>
									<option value="pure_paragraphs" <?php selected( $def_mode, 'pure_paragraphs' ); ?>>فقط پاراگراف خالص (&lt;p&gt; بدون استایل)</option>
								</select>
							</p>
							<p>
								<label class="sca-label" for="sca_default_merge_mode">نحوه ادغام با متن قبلی</label>
								<select id="sca_default_merge_mode" name="sca_default_merge_mode">
									<option value="merge_styled" <?php selected( $def_merge, 'merge_styled' ); ?>>ادغام یکپارچه داخل باکس قالب تیروژ (حفظ ۱۰۰٪ متن و تصاویر قبلی)</option>
									<option value="append_only" <?php selected( $def_merge, 'append_only' ); ?>>فقط الحاق به انتهای متن قبلی بدون تغییر قاب</option>
								</select>
							</p>
							<p>
								<label class="sca-label" for="sca_default_paragraphs">تعداد پاراگراف تکمیلی</label>
								<select id="sca_default_paragraphs" name="sca_default_paragraphs">
									<option value="3" <?php selected( $def_para, 3 ); ?>>۳ پاراگراف</option>
									<option value="2" <?php selected( $def_para, 2 ); ?>>۲ پاراگراف</option>
								</select>
							</p>
							<p>
								<label class="sca-label" for="sca_default_status">وضعیت پیش‌فرض هنگام آپلود</label>
								<select id="sca_default_status" name="sca_default_status">
									<option value="draft" <?php selected( $def_status, 'draft' ); ?>>ذخیره به‌عنوان پیش‌نویس (Draft)</option>
									<option value="publish" <?php selected( $def_status, 'publish' ); ?>>انتشار فوری در سایت (Publish)</option>
									<option value="keep" <?php selected( $def_status, 'keep' ); ?>>حفظ وضعیت فعلی صفحه</option>
								</select>
							</p>
						</div>
						<div class="sca-row">
							<button type="submit" name="sca_save_settings" class="button button-primary">ذخیره کلید و تنظیمات</button>
							<button type="button" id="sca-test-api" class="button">تست اتصال به اپلیکیشن</button>
						</div>
						<div id="sca-test-result" class="sca-status"></div>
					</form>
				</div>
				<script>
				jQuery(function($){
					$('#sca-copy-sync-key').on('click', function(){
						var el = document.getElementById('sca_unified_key');
						el.select();
						document.execCommand('copy');
						$(this).text('کپی شد');
					});
					$('#sca-test-api').on('click', function(){
						var btn = $(this).prop('disabled', true).text('در حال بررسی...');
						$.post(ajaxurl, {
							action: 'sca_test_connection',
							nonce: '<?php echo esc_js( $nonce ); ?>',
							api_url: $('#sca_api_url').val(),
							unified_key: $('#sca_unified_key').val()
						}, function(res){
							btn.prop('disabled', false).text('تست اتصال به اپلیکیشن');
							var box = $('#sca-test-result').show().removeClass('ok err');
							if (res.success) {
								box.addClass('ok').text(res.data && res.data.message ? res.data.message : 'اتصال برقرار است.');
							} else {
								box.addClass('err').text(res.data && res.data.message ? res.data.message : 'خطا در اتصال');
							}
						});
					});
				});
				</script>

			<?php elseif ( 'history' === $active_tab ) : ?>
				<div class="sca-card">
					<h3>آخرین محتواهای آپلودشده در سایت</h3>
					<?php if ( empty( $history ) ) : ?>
						<p>هنوز محتوایی توسط افزونه آپلود نشده است.</p>
					<?php else : ?>
						<table class="widefat striped">
							<thead>
								<tr>
									<th>عنوان</th>
									<th>نوع</th>
									<th>قالب</th>
									<th>وضعیت</th>
									<th>کلمات اضافه‌شده</th>
									<th>تاریخ</th>
									<th>مشاهده</th>
								</tr>
							</thead>
							<tbody>
								<?php foreach ( $history as $row ) : ?>
									<tr>
										<td><?php echo esc_html( $row['title'] ?? '' ); ?></td>
										<td><?php echo ( 'product' === ( $row['post_type'] ?? '' ) ) ? 'محصول' : 'مقاله'; ?></td>
										<td><?php echo ( 'pure_paragraphs' === ( $row['output_mode'] ?? '' ) ) ? 'پاراگراف خالص' : 'قالب یکپارچه تیروژ'; ?></td>
										<td><?php echo ( 'publish' === ( $row['post_status'] ?? '' ) ) ? 'منتشرشده' : 'پیش‌نویس'; ?></td>
										<td><?php echo absint( $row['word_count'] ?? 0 ); ?> کلمه</td>
										<td><?php echo esc_html( $row['date'] ?? '' ); ?></td>
										<td>
											<a href="<?php echo esc_url( $row['url'] ?? '#' ); ?>" target="_blank">مشاهده</a>
											<?php
											$hist_pid = absint( $row['post_id'] ?? 0 );
											if ( $hist_pid > 0 && '' !== (string) get_post_meta( $hist_pid, '_sca_backup_content', true ) ) :
											?>
												| <a href="#" class="sca-restore-btn" data-post-id="<?php echo $hist_pid; ?>" style="color:#b91c1c;">بازگردانی قبل از ادغام</a>
											<?php endif; ?>
										</td>
									</tr>
								<?php endforeach; ?>
							</tbody>
						</table>
						<div id="sca-restore-status" class="sca-status"></div>
						<script>
						jQuery(function($){
							$('.sca-restore-btn').on('click', function(e){
								e.preventDefault();
								var pid = $(this).data('post-id');
								var link = $(this).text('در حال بازگردانی...');
								$.post(ajaxurl, {
									action: 'sca_restore_backup',
									nonce: '<?php echo esc_js( $nonce ); ?>',
									post_id: pid
								}, function(res){
									link.text('بازگردانی قبل از ادغام');
									var box = $('#sca-restore-status').show().removeClass('ok err');
									if (res.success) {
										box.addClass('ok').text(res.data.message);
									} else {
										box.addClass('err').text(res.data && res.data.message ? res.data.message : 'خطا در بازگردانی');
									}
								});
							});
						});
						</script>
					<?php endif; ?>
				</div>

			<?php else : ?>
				<div class="sca-card">
					<label class="sca-label" for="sca-url">۱. لینک محصول یا مقاله سایت خود را وارد کنید (یا از تب «مرور دسته‌بندی» انتخاب نمایید)</label>
					<div class="sca-row">
						<input type="url" id="sca-url" class="sca-input" style="flex:1;direction:ltr;text-align:left;" placeholder="https://yoursite.com/product/sample-product/" value="<?php echo esc_attr( $prefill_url ); ?>" />
						<button type="button" id="sca-btn-extract" class="button button-primary">خواندن و بررسی لینک</button>
					</div>
					<div id="sca-extract-status" class="sca-status"></div>

					<div id="sca-extracted-panel" style="display:none;margin-top:18px;">
						<div class="sca-meta-grid">
							<div><strong>عنوان:</strong><div id="sca-meta-title"></div></div>
							<div><strong>نوع محتوا:</strong><div id="sca-meta-type"></div></div>
							<div><strong>وضعیت فعلی:</strong><div id="sca-meta-status"></div></div>
							<div><strong>کلمات فعلی:</strong><div id="sca-meta-words"></div></div>
							<div><strong>کلمات کلیدی:</strong><div id="sca-meta-keywords"></div></div>
						</div>

						<label class="sca-label" for="sca-instruction">۲. دستور شما برای نوشتن پاراگراف‌های تکمیلی و بخش‌های سئو (محتوای قبلی دست‌نخورده می‌ماند)</label>
						<textarea id="sca-instruction" rows="3" class="sca-input" placeholder="مثال: درباره کاربردهای عملی، ترکیبات موثر، نکات نگهداری و راهنمای خرید این محصول بنویس تا متن قبلی کامل‌تر شود."></textarea>

						<div class="sca-row" style="margin-top:12px;">
							<div>
								<label for="sca-output-mode"><strong>قالب خروجی:</strong></label>
								<select id="sca-output-mode">
									<option value="tiroojh_merged" <?php selected( $def_mode, 'tiroojh_merged' ); ?>>قالب یکپارچه تیروژ + پاراگراف تکمیلی</option>
									<option value="pure_paragraphs" <?php selected( $def_mode, 'pure_paragraphs' ); ?>>فقط پاراگراف خالص (&lt;p&gt;)</option>
								</select>
							</div>
							<div>
								<label for="sca-merge-mode"><strong>نحوه ادغام:</strong></label>
								<select id="sca-merge-mode">
									<option value="merge_styled" <?php selected( $def_merge, 'merge_styled' ); ?>>ادغام یکپارچه در قالب تیروژ (حفظ ۱۰۰٪ متن قبلی)</option>
									<option value="append_only" <?php selected( $def_merge, 'append_only' ); ?>>فقط الحاق به انتها</option>
								</select>
							</div>
							<div>
								<label for="sca-para-count"><strong>پاراگراف تکمیلی:</strong></label>
								<select id="sca-para-count">
									<option value="3" <?php selected( $def_para, 3 ); ?>>۳ پاراگراف</option>
									<option value="2" <?php selected( $def_para, 2 ); ?>>۲ پاراگراف</option>
								</select>
							</div>
							<div>
								<label for="sca-auto-upload"><strong>عملیات پس از تولید:</strong></label>
								<select id="sca-auto-upload">
									<option value="none">فقط پیش‌نمایش (بدون آپلود خودکار)</option>
									<option value="draft" <?php selected( $def_status, 'draft' ); ?>>تولید و آپلود به‌عنوان پیش‌نویس (Draft)</option>
									<option value="publish" <?php selected( $def_status, 'publish' ); ?>>تولید و انتشار خودکار (Publish)</option>
								</select>
							</div>
							<div style="flex:1;min-width:180px;">
								<input type="text" id="sca-extra-kw" class="sca-input" placeholder="کلمات کلیدی اضافی (با کاما)" />
							</div>
							<button type="button" id="sca-btn-generate" class="button button-primary">تولید محتوای سئو شده</button>
						</div>

						<div class="sca-row" style="margin-top:10px;font-size:12px;color:#334155;">
							<label><input type="checkbox" id="sca-opt-seo-meta" checked /> بروزرسانی متادیسکریپشن Yoast/RankMath و فیلد نام انگلیسی</label>
							<label><input type="checkbox" id="sca-opt-short-desc" /> بروزرسانی توضیح کوتاه ووکامرس (Short Description)</label>
						</div>

						<div id="sca-gen-status" class="sca-status"></div>
					</div>

					<div id="sca-preview-panel" style="display:none;margin-top:20px;border-top:1px solid #e2e8f0;padding-top:16px;">
						<h3>۳. پیش‌نمایش محتوای تولیدشده و آپلود در انتهای صفحه</h3>
						<p class="description" id="sca-health-summary"></p>

						<div id="sca-seo-meta-summary" class="sca-seo-meta-box" style="display:none;"></div>

						<div class="sca-preview-box" id="sca-preview-visual"></div>

						<label class="sca-label" style="margin-top:12px;">سورس HTML (بدون نیم‌فاصله — آماده افزودن به انتهای متن قبلی):</label>
						<textarea id="sca-preview-source" rows="5" class="sca-code" readonly></textarea>

						<div class="sca-row" style="margin-top:14px;">
							<button type="button" data-status="publish" class="button button-primary sca-upload-btn">انتشار مستقیم در سایت (Publish)</button>
							<button type="button" data-status="draft" class="button sca-upload-btn">آپلود به‌عنوان پیش‌نویس (Draft)</button>
							<button type="button" data-status="keep" class="button sca-upload-btn">افزودن با حفظ وضعیت فعلی</button>
							<span id="sca-append-links"></span>
						</div>
						<div id="sca-append-status" class="sca-status"></div>
					</div>
				</div>

				<script>
				jQuery(function($){
					var currentData = null;
					var generatedPayload = null;
					var pollTimer = null;

					function showStatus(el, ok, msg) {
						$(el).show().removeClass('ok err').addClass(ok ? 'ok' : 'err').text(msg);
					}

					function statusLabel(st) {
						if (st === 'publish') return 'منتشرشده';
						if (st === 'draft') return 'پیش‌نویس';
						return st || '-';
					}

					function renderGeneratedResult(data) {
						generatedPayload = data;
						$('#sca-preview-visual').html(data.html);
						$('#sca-preview-source').val(data.html);
						$('#sca-health-summary').text(
							'تعداد کلمات جدید: ' + data.word_count +
							' | نیم‌فاصله در سورس: ' + data.zwnj_count +
							' | عدم تکرار: ' + data.novelty + '%'
						);

						var metaLines = [];
						if (data.englishName) {
							metaLines.push('<div><strong>نام انگلیسی:</strong> <span dir="ltr">' + $('<div>').text(data.englishName).html() + '</span></div>');
						}
						if (data.metaDescription) {
							metaLines.push('<div><strong>متادیسکریپشن (' + data.metaDescription.length + ' کاراکتر):</strong> ' + $('<div>').text(data.metaDescription).html() + '</div>');
						}
						if (data.mainKeywords && data.mainKeywords.length) {
							metaLines.push('<div><strong>کلمه کلیدی اصلی:</strong> ' + $('<div>').text(data.mainKeywords.join('، ')).html() + '</div>');
						}
						if (data.secondaryKeywords && data.secondaryKeywords.length) {
							metaLines.push('<div><strong>کلمات کلیدی فرعی:</strong> ' + $('<div>').text(data.secondaryKeywords.join(' · ')).html() + '</div>');
						}
						if (metaLines.length) {
							$('#sca-seo-meta-summary').html(metaLines.join('')).show();
						} else {
							$('#sca-seo-meta-summary').hide();
						}

						$('#sca-preview-panel').show();
						$('.sca-upload-btn').toggle(!!(currentData && currentData.can_append));
						$('#sca-gen-status').hide();

						if (data.auto_uploaded) {
							var up = data.auto_uploaded;
							$('#sca-meta-status').text(statusLabel(up.post_status));
							showStatus('#sca-append-status', true, 'محتوای جدید تولید و با وضعیت «' + statusLabel(up.post_status) + '» به انتهای صفحه آپلود شد.');
							$('#sca-append-links').html(
								'<a class="button" target="_blank" href="' + up.permalink + '">مشاهده صفحه</a> ' +
								'<a class="button" target="_blank" href="' + up.edit_link + '">ویرایش در وردپرس</a>'
							);
						}
					}

					function pollJobStatus(jobId, btn, attempts) {
						if (attempts > 55) {
							btn.prop('disabled', false).text('تولید محتوای سئو شده');
							showStatus('#sca-gen-status', false, 'پاسخی از اپلیکیشن دریافت نشد. لطفاً تب اپلیکیشن را باز کنید و مطمئن شوید در نوار بالا وضعیت «متصل» با همین کلید واحد فعال است.');
							return;
						}
						pollTimer = setTimeout(function(){
							$.post(ajaxurl, {
								action: 'sca_check_job',
								nonce: '<?php echo esc_js( $nonce ); ?>',
								job_id: jobId
							}, function(res){
								if (!res.success) {
									btn.prop('disabled', false).text('تولید محتوای سئو شده');
									showStatus('#sca-gen-status', false, res.data && res.data.message ? res.data.message : 'خطا در تولید محتوا');
									return;
								}
								if (res.data.status === 'completed' && res.data.data) {
									btn.prop('disabled', false).text('تولید محتوای سئو شده');
									renderGeneratedResult(res.data.data);
									return;
								}
								pollJobStatus(jobId, btn, attempts + 1);
							});
						}, 1500);
					}

					$('#sca-btn-extract').on('click', function(){
						var url = $('#sca-url').val().trim();
						if (!url) { showStatus('#sca-extract-status', false, 'لطفاً لینک را وارد کنید.'); return; }
						var btn = $(this).prop('disabled', true).text('در حال خواندن...');
						$('#sca-extract-status').hide();
						$.post(ajaxurl, { action: 'sca_extract_url', nonce: '<?php echo esc_js( $nonce ); ?>', url: url }, function(res){
							btn.prop('disabled', false).text('خواندن و بررسی لینک');
							if (!res.success) {
								showStatus('#sca-extract-status', false, res.data && res.data.message ? res.data.message : 'خطا در خواندن لینک');
								return;
							}
							currentData = res.data;
							$('#sca-meta-title').text(currentData.title || '-');
							$('#sca-meta-type').text(currentData.content_type === 'product' ? 'محصول ووکامرس' : 'مقاله / نوشته');
							$('#sca-meta-status').text(statusLabel(currentData.post_status));
							$('#sca-meta-words').text((currentData.word_count || 0) + ' کلمه');
							$('#sca-meta-keywords').text((currentData.keywords && currentData.keywords.length) ? currentData.keywords.join('، ') : 'استخراج از متن و عنوان');
							$('#sca-extracted-panel').show();
							$('#sca-preview-panel').hide();
							$('#sca-append-status').hide();
							showStatus('#sca-extract-status', true, 'اطلاعات نوشته/محصول خوانده شد. متن فعلی دست‌نخورده باقی میماند.');
						});
					});

					$('#sca-btn-generate').on('click', function(){
						if (!currentData) return;
						if (pollTimer) clearTimeout(pollTimer);
						var btn = $(this).prop('disabled', true).text('در حال تولید محتوای یکپارچه...');
						$('#sca-gen-status').hide();
						$('#sca-append-status').hide();
						$.post(ajaxurl, {
							action: 'sca_generate_content',
							nonce: '<?php echo esc_js( $nonce ); ?>',
							post_id: currentData.post_id,
							url: currentData.url,
							title: currentData.title,
							keywords: currentData.keywords,
							extra_keywords: $('#sca-extra-kw').val(),
							existing_content: currentData.existing_content,
							instruction: $('#sca-instruction').val(),
							paragraph_count: $('#sca-para-count').val(),
							output_mode: $('#sca-output-mode').val(),
							merge_mode: $('#sca-merge-mode').val(),
							store_name: '<?php echo esc_js( $store_name ); ?>',
							content_type: currentData.content_type,
							auto_upload_status: currentData.can_append ? $('#sca-auto-upload').val() : 'none',
							update_seo_meta: $('#sca-opt-seo-meta').is(':checked') ? 1 : 0,
							update_short_desc: $('#sca-opt-short-desc').is(':checked') ? 1 : 0
						}, function(res){
							if (!res.success) {
								btn.prop('disabled', false).text('تولید محتوای سئو شده');
								showStatus('#sca-gen-status', false, res.data && res.data.message ? res.data.message : 'خطا در تولید محتوا');
								return;
							}
							if (res.data && res.data.queued && res.data.job_id) {
								showStatus('#sca-gen-status', true, 'درخواست به اپلیکیشن همگام‌شده ارسال شد؛ در حال دریافت بسته محتوای سئو شده...');
								pollJobStatus(res.data.job_id, btn, 0);
								return;
							}
							btn.prop('disabled', false).text('تولید محتوای سئو شده');
							renderGeneratedResult(res.data);
						});
					});

					$('.sca-upload-btn').on('click', function(){
						if (!currentData || !currentData.post_id || !generatedPayload || !generatedPayload.html) return;
						var targetStatus = $(this).data('status');
						var btns = $('.sca-upload-btn').prop('disabled', true);
						$.post(ajaxurl, {
							action: 'sca_append_content',
							nonce: '<?php echo esc_js( $nonce ); ?>',
							post_id: currentData.post_id,
							html: generatedPayload.html,
							output_mode: generatedPayload.output_mode || $('#sca-output-mode').val(),
							merge_mode: $('#sca-merge-mode').val(),
							post_status: targetStatus,
							meta_description: generatedPayload.metaDescription || '',
							english_name: generatedPayload.englishName || '',
							focus_keyword: (generatedPayload.mainKeywords && generatedPayload.mainKeywords[0]) ? generatedPayload.mainKeywords[0] : '',
							short_description: generatedPayload.shortDescriptionHtml || '',
							update_seo_meta: $('#sca-opt-seo-meta').is(':checked') ? 1 : 0,
							update_short_desc: $('#sca-opt-short-desc').is(':checked') ? 1 : 0
						}, function(res){
							btns.prop('disabled', false);
							if (!res.success) {
								showStatus('#sca-append-status', false, res.data && res.data.message ? res.data.message : 'خطا در آپلود به سایت');
								return;
							}
							$('#sca-meta-status').text(statusLabel(res.data.post_status));
							showStatus('#sca-append-status', true, 'محتوا با موفقیت به انتهای متن قبلی اضافه شد (وضعیت فعلی: ' + statusLabel(res.data.post_status) + ').');
							$('#sca-append-links').html(
								'<a class="button" target="_blank" href="' + res.data.permalink + '">مشاهده صفحه</a> ' +
								'<a class="button" target="_blank" href="' + res.data.edit_link + '">ویرایش در وردپرس</a>'
							);
						});
					});

					if ($('#sca-url').val().trim()) {
						$('#sca-btn-extract').trigger('click');
					}
				});
				</script>
			<?php endif; ?>
		</div>
		<?php
	}
}
`;

  const readmeTxt = `=== افزونه تکمیل محتوای سئو وردپرس + قالب تیروژ (API) ===
Contributors: seo-content-appender
Requires at least: 5.4
Tested up to: 6.7
Requires PHP: 7.0
Stable tag: 2.1.0
License: GPLv2 or later

نسخه یکپارچه ۲.۱.۰: ادغام بصری بدون حذف (حفظ ۱۰۰٪ متن و تصاویر قبلی در باکس قالب تیروژ + نسخه پشتیبان ۱ کلیکی + افزودن ۲ یا ۳ پاراگراف غیرتکراری سئو شده + کارت‌های شناسنامه سریع، سازگاری، عملکرد، ترکیبات، مراحل استفاده، روتین، FAQ، متادیسکریپشن Yoast/RankMath و توضیح کوتاه ووکامرس) با محافظت کامل از CSS Grid و SVG در وردپرس، بدون نیم‌فاصله و متصل با یک کلید واحد.
`;

  return [
    {
      path: 'seo-content-appender/seo-content-appender.php',
      title: 'seo-content-appender.php',
      description: 'فایل اصلی نسخه ۲.۱.۰، استایل فرانت‌اند قالب تیروژ، کلید اتصال واحد و صف همگام‌سازی',
      language: 'php',
      content: mainPluginPhp,
    },
    {
      path: 'seo-content-appender/includes/class-sca-extractor.php',
      title: 'includes/class-sca-extractor.php',
      description: 'خواندن لینک مقاله و محصول، استخراج عنوان، وضعیت انتشار، کلمات کلیدی و متن موجود',
      language: 'php',
      content: extractorPhp,
    },
    {
      path: 'seo-content-appender/includes/class-sca-sanitizer.php',
      title: 'includes/class-sca-sanitizer.php',
      description: 'حذف نیم‌فاصله + مجوز safecss_filter_attr_allow_css برای CSS Grid، بازیابی viewBox و جلوگیری از تداخل wpautop',
      language: 'php',
      content: sanitizerPhp,
    },
    {
      path: 'seo-content-appender/includes/class-sca-api-client.php',
      title: 'includes/class-sca-api-client.php',
      description: 'کلاینت اتصال یکپارچه با کلید واحد و سوییچ خودکار به همگام‌سازی زنده بدون خطای ۴۰۳',
      language: 'php',
      content: apiClientPhp,
    },
    {
      path: 'seo-content-appender/includes/class-sca-admin.php',
      title: 'includes/class-sca-admin.php',
      description: 'پنل مدیریت نسخه ۲.۱.۰ با ادغام بصری بدون حذف، پشتیبان‌گیری و بازگردانی ۱ کلیکی، مرور دسته‌بندی و انتشار/پیش‌نویس',
      language: 'php',
      content: adminPhp,
    },
    {
      path: 'seo-content-appender/readme.txt',
      title: 'readme.txt',
      description: 'مستندات استاندارد وردپرس نسخه ۲.۱.۰',
      language: 'txt',
      content: readmeTxt,
    },
  ];
}
