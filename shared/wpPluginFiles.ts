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
 * Description: نسخه یکپارچه ۲.۴.۱: حذف کامل متن قبلی محصول/مقاله و میکس با محتوای جدید به‌صورت کاملاً تازه و بدون تکرار (با حفظ تصاویر قبلی) + بررسی تصویر محصول (Vision) + آپلود خودکار نام انگلیسی محصول + میز کار کارت‌های محصول.
 * Version:     2.4.1
 * Author:      SEO Content Appender
 * Text Domain: seo-content-appender
 * Requires at least: 5.4
 * Requires PHP: 7.0
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

define( 'SCA_VERSION', '2.4.1' );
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
		add_option( 'sca_default_paragraphs', 2 );
	}
	if ( false === get_option( 'sca_default_output_mode' ) ) {
		add_option( 'sca_default_output_mode', 'tiroojh_merged' );
	}
	if ( false === get_option( 'sca_default_merge_mode' ) ) {
		add_option( 'sca_default_merge_mode', 'smart_merge' );
	}
	if ( false === get_option( 'sca_store_name' ) ) {
		$site_title = get_bloginfo( 'name' );
		add_option( 'sca_store_name', ! empty( $site_title ) ? $site_title : 'فروشگاه لوازم آرایشی تیروژ' );
	}
	if ( false === get_option( 'sca_default_status' ) ) {
		add_option( 'sca_default_status', 'draft' );
	}
	if ( false === get_option( 'sca_analyze_images' ) ) {
		add_option( 'sca_analyze_images', 1 );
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
			if ( ! in_array( $merge_mode, array( 'smart_merge', 'merge_styled', 'append_only' ), true ) ) {
				$merge_mode = 'smart_merge';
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
				'visionUsed'           => ! empty( $result['visionUsed'] ),
				'analyzedImagesCount'  => isset( $result['analyzedImagesCount'] ) ? absint( $result['analyzedImagesCount'] ) : 0,
			);

			$post_id     = isset( $jobs[ $job_id ]['post_id'] ) ? absint( $jobs[ $job_id ]['post_id'] ) : 0;
			$auto_status = isset( $jobs[ $job_id ]['auto_status'] ) ? sanitize_key( $jobs[ $job_id ]['auto_status'] ) : 'none';

			if ( $post_id > 0 && in_array( $auto_status, array( 'publish', 'draft', 'keep' ), true ) ) {
				$raw_job_merge  = isset( $jobs[ $job_id ]['merge_mode'] ) ? sanitize_key( (string) $jobs[ $job_id ]['merge_mode'] ) : 'smart_merge';
				$job_merge_mode = in_array( $raw_job_merge, array( 'smart_merge', 'merge_styled', 'append_only' ), true )
					? $raw_job_merge
					: 'smart_merge';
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

	// 6. List all WooCommerce product categories & WordPress blog categories
	register_rest_route( 'sca/v1', '/categories', array(
		'methods'             => 'GET',
		'permission_callback' => 'sca_verify_rest_sync_permission',
		'callback'            => function () {
			return rest_ensure_response( array(
				'ok'         => true,
				'categories' => SCA_Extractor::list_categories(),
			) );
		},
	) );

	// 7. Fetch products or blog articles from a Category URL or Taxonomy + Term ID
	register_rest_route( 'sca/v1', '/category-items', array(
		'methods'             => 'POST',
		'permission_callback' => 'sca_verify_rest_sync_permission',
		'callback'            => function ( $request ) {
			$raw_per_page = $request->get_param( 'per_page' );
			$args         = array(
				'category_url' => esc_url_raw( (string) $request->get_param( 'category_url' ) ),
				'taxonomy'     => sanitize_key( (string) $request->get_param( 'taxonomy' ) ),
				'term_id'      => absint( $request->get_param( 'term_id' ) ),
				'search'       => sanitize_text_field( (string) $request->get_param( 'search' ) ),
				'per_page'     => ( null !== $raw_per_page && '' !== $raw_per_page ) ? intval( $raw_per_page ) : 0,
				'page'         => max( 1, absint( $request->get_param( 'page' ) ) ),
			);
			$data = SCA_Extractor::list_category_items( $args );
			if ( is_wp_error( $data ) ) {
				return $data;
			}
			return rest_ensure_response( $data );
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

			$image_urls = array();
			$featured   = get_the_post_thumbnail_url( $post_id, 'large' );
			if ( ! $featured ) {
				$featured = get_the_post_thumbnail_url( $post_id, 'full' );
			}
			if ( is_string( $featured ) && '' !== trim( $featured ) ) {
				$image_urls[] = trim( $featured );
			}

			if ( 'product' === $post_type && function_exists( 'wc_get_product' ) ) {
				$product_obj = wc_get_product( $post_id );
				if ( $product_obj && method_exists( $product_obj, 'get_gallery_image_ids' ) ) {
					$gallery_ids = (array) $product_obj->get_gallery_image_ids();
					foreach ( array_slice( $gallery_ids, 0, 2 ) as $gid ) {
						$g_url = wp_get_attachment_image_url( (int) $gid, 'large' );
						if ( ! $g_url ) {
							$g_url = wp_get_attachment_image_url( (int) $gid, 'full' );
						}
						if ( is_string( $g_url ) && '' !== trim( $g_url ) && ! in_array( trim( $g_url ), $image_urls, true ) ) {
							$image_urls[] = trim( $g_url );
						}
					}
				}
			}

			$image_urls    = array_values( array_slice( array_unique( $image_urls ), 0, 3 ) );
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
				'image_url'        => ! empty( $image_urls ) ? $image_urls[0] : '',
				'image_urls'       => $image_urls,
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

	/**
	 * Resolves a WordPress/WooCommerce category archive URL (including Persian/URL-encoded slugs)
	 * to its taxonomy ('product_cat' or 'category') and WP_Term object.
	 */
	public static function resolve_category_from_url( $url ) {
		$url = trim( (string) $url );
		if ( '' === $url ) {
			return null;
		}

		$query_str = wp_parse_url( $url, PHP_URL_QUERY );
		if ( ! empty( $query_str ) ) {
			parse_str( $query_str, $params );
			if ( ! empty( $params['product_cat'] ) && taxonomy_exists( 'product_cat' ) ) {
				$t = get_term_by( 'slug', sanitize_title( rawurldecode( (string) $params['product_cat'] ) ), 'product_cat' );
				if ( $t instanceof WP_Term ) {
					return array( 'taxonomy' => 'product_cat', 'term' => $t );
				}
			}
			if ( ! empty( $params['cat'] ) && taxonomy_exists( 'category' ) ) {
				$t = get_term( absint( $params['cat'] ), 'category' );
				if ( $t instanceof WP_Term ) {
					return array( 'taxonomy' => 'category', 'term' => $t );
				}
			}
			if ( ! empty( $params['category_name'] ) && taxonomy_exists( 'category' ) ) {
				$t = get_term_by( 'slug', sanitize_title( rawurldecode( (string) $params['category_name'] ) ), 'category' );
				if ( $t instanceof WP_Term ) {
					return array( 'taxonomy' => 'category', 'term' => $t );
				}
			}
		}

		$decoded_path = trim( (string) rawurldecode( (string) wp_parse_url( $url, PHP_URL_PATH ) ), '/' );
		if ( '' === $decoded_path ) {
			return null;
		}

		$segments = array_values( array_filter( explode( '/', $decoded_path ), function ( $seg ) {
			return '' !== $seg && 'page' !== strtolower( $seg ) && ! ctype_digit( $seg );
		} ) );

		if ( empty( $segments ) ) {
			return null;
		}

		$slug_candidate = end( $segments );
		$lower_path     = strtolower( $decoded_path );

		// Prefer product_cat when URL hints WooCommerce category
		$tax_order = ( false !== strpos( $lower_path, 'product-category' ) || false !== strpos( $lower_path, 'product_cat' ) || false !== strpos( $lower_path, 'shop' ) )
			? array( 'product_cat', 'category' )
			: array( 'category', 'product_cat' );

		$raw_slug_candidates = array_unique( array(
			$slug_candidate,
			sanitize_title( $slug_candidate ),
			strtolower( rawurlencode( $slug_candidate ) ),
		) );

		foreach ( $tax_order as $tax ) {
			if ( ! taxonomy_exists( $tax ) ) {
				continue;
			}
			foreach ( $raw_slug_candidates as $cand ) {
				if ( '' === $cand ) {
					continue;
				}
				$term = get_term_by( 'slug', $cand, $tax );
				if ( $term instanceof WP_Term ) {
					return array( 'taxonomy' => $tax, 'term' => $term );
				}
			}
		}

		// Secondary fallback: match against term links or decoded slugs
		foreach ( $tax_order as $tax ) {
			if ( ! taxonomy_exists( $tax ) ) {
				continue;
			}
			$all_terms = get_terms( array( 'taxonomy' => $tax, 'hide_empty' => false ) );
			if ( is_wp_error( $all_terms ) || ! is_array( $all_terms ) ) {
				continue;
			}
			$norm_target = untrailingslashit( rawurldecode( $url ) );
			foreach ( $all_terms as $term ) {
				$t_slug = rawurldecode( (string) $term->slug );
				if ( $t_slug === $slug_candidate ) {
					return array( 'taxonomy' => $tax, 'term' => $term );
				}
				$t_link = get_term_link( $term );
				if ( ! is_wp_error( $t_link ) && untrailingslashit( rawurldecode( (string) $t_link ) ) === $norm_target ) {
					return array( 'taxonomy' => $tax, 'term' => $term );
				}
			}
		}

		return null;
	}

	/**
	 * Lists all WooCommerce product categories and blog categories.
	 */
	public static function list_categories() {
		$out = array(
			'product_cat' => array(),
			'category'    => array(),
		);
		foreach ( array( 'product_cat', 'category' ) as $tax ) {
			if ( ! taxonomy_exists( $tax ) ) {
				continue;
			}
			$terms = get_terms( array(
				'taxonomy'   => $tax,
				'hide_empty' => false,
				'orderby'    => 'count',
				'order'      => 'DESC',
			) );
			if ( is_wp_error( $terms ) || ! is_array( $terms ) ) {
				continue;
			}
			foreach ( $terms as $term ) {
				$link = get_term_link( $term );
				$out[ $tax ][] = array(
					'id'       => (int) $term->term_id,
					'name'     => html_entity_decode( (string) $term->name, ENT_QUOTES, 'UTF-8' ),
					'slug'     => (string) $term->slug,
					'taxonomy' => $tax,
					'count'    => (int) $term->count,
					'url'      => is_wp_error( $link ) ? '' : (string) $link,
				);
			}
		}
		return $out;
	}

	/**
	 * Lists ALL products or blog articles from a Category URL or Taxonomy + Term ID (no 100-item cap).
	 */
	public static function list_category_items( $args = array() ) {
		$category_url = isset( $args['category_url'] ) ? trim( (string) $args['category_url'] ) : '';
		$taxonomy     = isset( $args['taxonomy'] ) ? sanitize_key( (string) $args['taxonomy'] ) : '';
		$term_id      = isset( $args['term_id'] ) ? absint( $args['term_id'] ) : 0;
		$search       = isset( $args['search'] ) ? sanitize_text_field( (string) $args['search'] ) : '';
		$per_page     = isset( $args['per_page'] ) ? intval( $args['per_page'] ) : 0;
		$page         = isset( $args['page'] ) ? max( 1, absint( $args['page'] ) ) : 1;

		// per_page <= 0 means return ALL matching items in the category (unlimited).
		$fetch_all = ( $per_page <= 0 );
		if ( ! $fetch_all && $per_page > 5000 ) {
			$per_page = 5000;
		}

		$category_name = 'همه موارد';
		if ( '' !== $category_url ) {
			$resolved = self::resolve_category_from_url( $category_url );
			if ( ! $resolved ) {
				return new WP_Error(
					'sca_category_not_found',
					'دسته‌بندی متناظر با این لینک در سایت وردپرسی پیدا نشد. مطمئن شوید لینک یک دسته‌بندی محصول یا مقاله معتبر از همین سایت است.',
					array( 'status' => 404 )
				);
			}
			$taxonomy      = $resolved['taxonomy'];
			$term_id       = (int) $resolved['term']->term_id;
			$category_name = html_entity_decode( (string) $resolved['term']->name, ENT_QUOTES, 'UTF-8' );
		} else {
			if ( ! in_array( $taxonomy, array( 'product_cat', 'category' ), true ) ) {
				$taxonomy = taxonomy_exists( 'product_cat' ) ? 'product_cat' : 'category';
			}
			if ( $term_id > 0 && taxonomy_exists( $taxonomy ) ) {
				$t = get_term( $term_id, $taxonomy );
				if ( $t instanceof WP_Term ) {
					$category_name = html_entity_decode( (string) $t->name, ENT_QUOTES, 'UTF-8' );
				}
			} else {
				$category_name = ( 'product_cat' === $taxonomy ) ? 'همه محصولات' : 'همه مقالات';
			}
		}

		$post_type = ( 'product_cat' === $taxonomy ) ? 'product' : 'post';

		$query_args = array(
			'post_type'              => $post_type,
			'posts_per_page'         => $fetch_all ? -1 : $per_page,
			'paged'                  => $fetch_all ? 1 : $page,
			'post_status'            => array( 'publish', 'draft', 'pending' ),
			'orderby'                => 'date',
			'order'                  => 'DESC',
			'ignore_sticky_posts'    => true,
			'no_found_rows'          => $fetch_all,
			'update_post_term_cache' => false,
			'update_post_meta_cache' => true,
		);

		if ( '' !== $search ) {
			$query_args['s'] = $search;
		}

		if ( $term_id > 0 && taxonomy_exists( $taxonomy ) ) {
			$query_args['tax_query'] = array(
				array(
					'taxonomy'         => $taxonomy,
					'field'            => 'term_id',
					'terms'            => $term_id,
					'include_children' => true,
				),
			);
		}

		$query = new WP_Query( $query_args );
		$items = array();
		if ( ! empty( $query->posts ) ) {
			foreach ( $query->posts as $post_obj ) {
				$pid        = (int) $post_obj->ID;
				$plain_body = trim( wp_strip_all_tags( strip_shortcodes( (string) $post_obj->post_content ) ) );
				$wc         = '' !== $plain_body ? count( preg_split( '/\\s+/u', $plain_body, -1, PREG_SPLIT_NO_EMPTY ) ) : 0;
				$thumb_url  = get_the_post_thumbnail_url( $pid, 'thumbnail' );
				$items[]    = array(
					'id'           => $pid,
					'title'        => html_entity_decode( get_the_title( $post_obj ), ENT_QUOTES, 'UTF-8' ),
					'status'       => (string) $post_obj->post_status,
					'post_type'    => $post_type,
					'content_type' => ( 'product' === $post_type ) ? 'product' : 'article',
					'url'          => get_permalink( $post_obj ),
					'edit_url'     => admin_url( 'post.php?post=' . $pid . '&action=edit' ),
					'word_count'   => $wc,
					'thumb'        => $thumb_url ? $thumb_url : '',
				);
			}
		}

		$total_found = $fetch_all ? count( $items ) : (int) $query->found_posts;
		$max_pages   = $fetch_all ? 1 : max( 1, (int) $query->max_num_pages );

		return array(
			'ok'            => true,
			'category_name' => $category_name,
			'taxonomy'      => $taxonomy,
			'term_id'       => $term_id,
			'content_type'  => ( 'product' === $post_type ) ? 'product' : 'article',
			'total'         => count( $items ),
			'total_found'   => $total_found,
			'page'          => $fetch_all ? 1 : $page,
			'max_pages'     => $max_pages,
			'has_more'      => ( ! $fetch_all && $page < $max_pages ),
			'items'         => $items,
		);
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

		$image_urls = array();
		if ( preg_match( '/<meta[^>]+property=(?:"|\\x27)og:image(?::secure_url)?(?:"|\\x27)[^>]+content=(?:"|\\x27)([^"\\x27]+)(?:"|\\x27)/i', $html, $m ) ) {
			$image_urls[] = trim( $m[1] );
		}
		if ( preg_match( '/<meta[^>]+name=(?:"|\\x27)twitter:image(?:"|\\x27)[^>]+content=(?:"|\\x27)([^"\\x27]+)(?:"|\\x27)/i', $html, $m ) ) {
			$cand = trim( $m[1] );
			if ( '' !== $cand && ! in_array( $cand, $image_urls, true ) ) {
				$image_urls[] = $cand;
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
			'image_url'        => ! empty( $image_urls ) ? $image_urls[0] : '',
			'image_urls'       => array_values( array_slice( $image_urls, 0, 3 ) ),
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

		$raw_extra_merge = isset( $extra_opts['merge_mode'] ) ? sanitize_key( (string) $extra_opts['merge_mode'] ) : 'smart_merge';
		$job_merge_mode  = in_array( $raw_extra_merge, array( 'smart_merge', 'merge_styled', 'append_only' ), true )
			? $raw_extra_merge
			: 'smart_merge';

		$jobs[ $job_id ] = array(
			'status'            => 'pending',
			'created_at'        => time(),
			'post_id'           => absint( $post_id ),
			'auto_status'       => sanitize_key( $auto_status ),
			'merge_mode'        => $job_merge_mode,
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
		$raw_merge   = isset( $payload['merge_mode'] ) ? sanitize_key( (string) $payload['merge_mode'] ) : 'smart_merge';
		$merge_mode  = in_array( $raw_merge, array( 'smart_merge', 'merge_styled', 'append_only' ), true )
			? $raw_merge
			: 'smart_merge';

		$body = array(
			'site_url'         => home_url(),
			'post_id'          => absint( $post_id ),
			'url'              => isset( $payload['url'] ) ? (string) $payload['url'] : '',
			'title'            => isset( $payload['title'] ) ? (string) $payload['title'] : '',
			'keywords'         => isset( $payload['keywords'] ) ? (array) $payload['keywords'] : array(),
			'existing_content' => isset( $payload['existing_content'] ) ? (string) $payload['existing_content'] : '',
			'instruction'      => isset( $payload['instruction'] ) ? (string) $payload['instruction'] : '',
			'paragraph_count'  => ( isset( $payload['paragraph_count'] ) && 3 === (int) $payload['paragraph_count'] ) ? 3 : 2,
			'content_type'     => isset( $payload['content_type'] ) ? (string) $payload['content_type'] : 'product',
			'output_mode'      => $output_mode,
			'merge_mode'       => $merge_mode,
			'store_name'       => ! empty( $payload['store_name'] ) ? (string) $payload['store_name'] : $store_name,
			'image_url'        => isset( $payload['image_url'] ) ? (string) $payload['image_url'] : '',
			'image_urls'       => isset( $payload['image_urls'] ) ? (array) $payload['image_urls'] : array(),
			'analyze_images'   => isset( $payload['analyze_images'] ) ? (bool) $payload['analyze_images'] : (bool) get_option( 'sca_analyze_images', 1 ),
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
							'visionUsed'           => ! empty( $decoded['visionUsed'] ),
							'analyzedImagesCount'  => isset( $decoded['analyzedImagesCount'] ) ? absint( $decoded['analyzedImagesCount'] ) : 0,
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
	 * Extracts existing media elements (figures, standalone images, videos, iframes, gallery shortcodes)
	 * from existing post_content so Smart Semantic Merge never loses product photos or before/after images.
	 */
	private static function extract_preserved_media_html( $html ) {
		if ( '' === trim( (string) $html ) ) {
			return '';
		}
		$media_blocks = array();
		$working      = (string) $html;

		// 1. Capture complete <figure>...</figure> blocks (images + captions)
		if ( preg_match_all( '/<figure\\b[^>]*>.*?<\\/figure>/is', $working, $fig_matches ) ) {
			foreach ( $fig_matches[0] as $fig ) {
				$media_blocks[] = trim( $fig );
			}
			$working = preg_replace( '/<figure\\b[^>]*>.*?<\\/figure>/is', '', $working );
		}

		// 2. Capture standalone <img> tags not already inside figures
		if ( preg_match_all( '/<img\\b[^>]*>/is', $working, $img_matches ) ) {
			foreach ( $img_matches[0] as $img ) {
				$media_blocks[] = '<div style="margin:10px 0;text-align:center;">' . trim( $img ) . '</div>';
			}
		}

		// 3. Capture <video>, <iframe>, and [gallery] shortcodes
		if ( preg_match_all( '/<(video|iframe)\\b[^>]*>.*?<\\/\\1>|\\[gallery[^\\]]*\\]/is', $working, $embed_matches ) ) {
			foreach ( $embed_matches[0] as $emb ) {
				$media_blocks[] = '<div style="margin:10px 0;">' . trim( $emb ) . '</div>';
			}
		}

		$media_blocks = array_values( array_unique( $media_blocks ) );
		if ( empty( $media_blocks ) ) {
			return '';
		}

		return '<div class="sca-tiroojh-wrap sca-tiroojh-media" dir="rtl" style="border: 1.5px solid #dc143c; border-radius: 14px; padding: 16px 14px; margin: 14px 0; background-color: #ffffff; box-sizing: border-box;">' . "\\n" . implode( "\\n", $media_blocks ) . "\\n" . '</div>';
	}

	/**
	 * Applies smart deduplicated merge, framed merge, or pure append to post_content.
	 * Always saves a one-time untouched snapshot in _sca_backup_content and preserves existing images/media.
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
		$raw_merge   = isset( $options['merge_mode'] ) ? sanitize_key( (string) $options['merge_mode'] ) : 'smart_merge';
		$merge_mode  = in_array( $raw_merge, array( 'smart_merge', 'merge_styled', 'append_only' ), true )
			? $raw_merge
			: 'smart_merge';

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

		if ( 'smart_merge' === $merge_mode ) {
			// Full-replace fresh mix: old text content is completely deleted and replaced by the freshly mixed $clean_new
			// so zero repetitive content remains. Original product/article images, figures, videos, and galleries are preserved!
			$preserved_media = self::extract_preserved_media_html( $existing_raw );
			$updated_body    = ( '' !== $preserved_media )
				? ( $clean_new . "\\n\\n" . $preserved_media )
				: $clean_new;
		} elseif ( 'tiroojh_merged' === $output_mode && 'merge_styled' === $merge_mode && '' !== trim( $existing_raw ) ) {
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

		// Optional SEO Meta sync (Yoast + RankMath)
		$meta_updated = false;
		if ( ! empty( $options['update_seo_meta'] ) ) {
			if ( ! empty( $options['meta_description'] ) ) {
				$clean_meta = SCA_Sanitizer::remove_zwnj( sanitize_text_field( (string) $options['meta_description'] ) );
				update_post_meta( $post_id, '_yoast_wpseo_metadesc', $clean_meta );
				update_post_meta( $post_id, 'rank_math_description', $clean_meta );
				update_post_meta( $post_id, '_rank_math_description', $clean_meta );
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

		// Sync English product name directly into theme Custom Field (product_en_name / _product_en_name / english_name + any matching *en_name* meta key)
		$english_name_updated = false;
		if ( ! empty( $options['english_name'] ) ) {
			$clean_eng = sanitize_text_field( (string) $options['english_name'] );
			if ( '' !== $clean_eng ) {
				update_post_meta( $post_id, 'product_en_name', $clean_eng );
				update_post_meta( $post_id, '_product_en_name', $clean_eng );
				update_post_meta( $post_id, 'english_name', $clean_eng );

				$existing_meta_keys = get_post_custom_keys( $post_id );
				if ( is_array( $existing_meta_keys ) ) {
					foreach ( $existing_meta_keys as $mk ) {
						$mk_str = (string) $mk;
						if (
							'' !== $mk_str &&
							0 !== strpos( $mk_str, '_sca_' ) &&
							( false !== stripos( $mk_str, 'en_name' ) || false !== stripos( $mk_str, 'english_name' ) )
						) {
							update_post_meta( $post_id, $mk_str, $clean_eng );
						}
					}
				}
				$english_name_updated = true;
				$meta_updated         = true;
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
			'post_id'              => $post_id,
			'post_status'          => $final_status,
			'meta_updated'         => $meta_updated,
			'english_name_updated' => $english_name_updated,
			'permalink'            => get_permalink( $post_id ),
			'edit_link'    => admin_url( 'post.php?post=' . $post_id . '&action=edit' ),
			'appended'     => $clean_new,
		);
	}

	public function ajax_get_category_items() {
		check_ajax_referer( 'sca_nonce', 'nonce' );
		if ( ! current_user_can( 'edit_posts' ) ) {
			wp_send_json_error( array( 'message' => 'دسترسی غیرمجاز.' ) );
		}

		$args = array(
			'category_url' => isset( $_POST['category_url'] ) ? esc_url_raw( wp_unslash( $_POST['category_url'] ) ) : '',
			'taxonomy'     => isset( $_POST['taxonomy'] ) ? sanitize_key( wp_unslash( $_POST['taxonomy'] ) ) : 'product_cat',
			'term_id'      => isset( $_POST['term_id'] ) ? absint( $_POST['term_id'] ) : 0,
			'search'       => isset( $_POST['search'] ) ? sanitize_text_field( wp_unslash( $_POST['search'] ) ) : '',
			'per_page'     => 0,
		);

		$data = SCA_Extractor::list_category_items( $args );
		if ( is_wp_error( $data ) ) {
			wp_send_json_error( array( 'message' => $data->get_error_message() ) );
		}

		wp_send_json_success( $data );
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
		$raw_merge   = isset( $_POST['merge_mode'] ) ? sanitize_key( wp_unslash( $_POST['merge_mode'] ) ) : 'smart_merge';
		$merge_mode  = in_array( $raw_merge, array( 'smart_merge', 'merge_styled', 'append_only' ), true ) ? $raw_merge : 'smart_merge';
		$store_name  = isset( $_POST['store_name'] ) ? sanitize_text_field( wp_unslash( $_POST['store_name'] ) ) : (string) get_option( 'sca_store_name', get_bloginfo( 'name' ) );

		$extra_opts = array(
			'merge_mode'        => $merge_mode,
			'update_seo_meta'   => ! empty( $_POST['update_seo_meta'] ),
			'update_short_desc' => ! empty( $_POST['update_short_desc'] ),
		);

		$raw_img_urls = isset( $_POST['image_urls'] ) ? (array) wp_unslash( $_POST['image_urls'] ) : array();
		$clean_imgs   = array_values( array_filter( array_map( 'esc_url_raw', $raw_img_urls ) ) );
		$single_img   = isset( $_POST['image_url'] ) ? esc_url_raw( wp_unslash( $_POST['image_url'] ) ) : '';
		if ( '' !== $single_img && ! in_array( $single_img, $clean_imgs, true ) ) {
			array_unshift( $clean_imgs, $single_img );
		}
		$analyze_images = isset( $_POST['analyze_images'] )
			? ! empty( $_POST['analyze_images'] )
			: (bool) get_option( 'sca_analyze_images', 1 );

		$payload = array(
			'post_id'          => $post_id,
			'url'              => isset( $_POST['url'] ) ? esc_url_raw( wp_unslash( $_POST['url'] ) ) : '',
			'title'            => isset( $_POST['title'] ) ? sanitize_text_field( wp_unslash( $_POST['title'] ) ) : '',
			'keywords'         => array_values( array_unique( $keywords ) ),
			'existing_content' => isset( $_POST['existing_content'] ) ? wp_kses_post( wp_unslash( $_POST['existing_content'] ) ) : '',
			'instruction'      => isset( $_POST['instruction'] ) ? sanitize_textarea_field( wp_unslash( $_POST['instruction'] ) ) : '',
			'paragraph_count'  => isset( $_POST['paragraph_count'] ) ? absint( $_POST['paragraph_count'] ) : 2,
			'content_type'     => isset( $_POST['content_type'] ) ? sanitize_key( wp_unslash( $_POST['content_type'] ) ) : 'product',
			'output_mode'      => $output_mode,
			'merge_mode'       => $merge_mode,
			'store_name'       => $store_name,
			'image_url'        => ! empty( $clean_imgs ) ? $clean_imgs[0] : $single_img,
			'image_urls'       => array_slice( $clean_imgs, 0, 3 ),
			'analyze_images'   => $analyze_images,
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
		$raw_merge   = isset( $_POST['merge_mode'] ) ? sanitize_key( wp_unslash( $_POST['merge_mode'] ) ) : 'smart_merge';
		$merge_mode  = in_array( $raw_merge, array( 'smart_merge', 'merge_styled', 'append_only' ), true ) ? $raw_merge : 'smart_merge';

		if ( ! in_array( $post_status, array( 'publish', 'draft', 'keep' ), true ) ) {
			$post_status = 'keep';
		}

		$options = array(
			'output_mode'       => $output_mode,
			'merge_mode'        => $merge_mode,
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
				برای تحلیل عنوان، تصاویر و متن فعلی محصول/مقاله، حذف متن قدیمی و میکس با محتوای تازه و بدون تکرار در قالب سئویی تیروژ:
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
				update_option( 'sca_default_paragraphs', ( isset( $_POST['sca_default_paragraphs'] ) && 3 === (int) $_POST['sca_default_paragraphs'] ) ? 3 : 2 );
				$def_mode = sanitize_key( wp_unslash( $_POST['sca_default_output_mode'] ?? 'tiroojh_merged' ) );
				if ( in_array( $def_mode, array( 'tiroojh_merged', 'pure_paragraphs' ), true ) ) {
					update_option( 'sca_default_output_mode', $def_mode );
				}
				$def_merge = sanitize_key( wp_unslash( $_POST['sca_default_merge_mode'] ?? 'smart_merge' ) );
				if ( in_array( $def_merge, array( 'smart_merge', 'merge_styled', 'append_only' ), true ) ) {
					update_option( 'sca_default_merge_mode', $def_merge );
				}
				update_option( 'sca_store_name', sanitize_text_field( wp_unslash( $_POST['sca_store_name'] ?? '' ) ) );
				$def_st = sanitize_key( wp_unslash( $_POST['sca_default_status'] ?? 'draft' ) );
				if ( in_array( $def_st, array( 'publish', 'draft', 'keep' ), true ) ) {
					update_option( 'sca_default_status', $def_st );
				}
				update_option( 'sca_analyze_images', ! empty( $_POST['sca_analyze_images'] ) ? 1 : 0 );
				echo '<div class="notice notice-success is-dismissible"><p>کلید اتصال واحد و تنظیمات نسخه ۲.۴.۰ ذخیره شد.</p></div>';
			}
		}

		$active_tab         = isset( $_GET['tab'] ) ? sanitize_key( wp_unslash( $_GET['tab'] ) ) : 'appender';
		$prefill_url        = isset( $_GET['prefill_url'] ) ? esc_url_raw( wp_unslash( $_GET['prefill_url'] ) ) : '';
		$unified_key        = sca_get_unified_key();
		$api_url            = get_option( 'sca_api_url', SCA_DEFAULT_API_URL );
		$def_para           = (int) get_option( 'sca_default_paragraphs', 2 );
		$def_mode           = get_option( 'sca_default_output_mode', 'tiroojh_merged' );
		$def_merge          = get_option( 'sca_default_merge_mode', 'smart_merge' );
		$store_name         = get_option( 'sca_store_name', get_bloginfo( 'name' ) );
		$def_status         = get_option( 'sca_default_status', 'draft' );
		$def_analyze_images = (int) get_option( 'sca_analyze_images', 1 );
		$sync_live          = SCA_API_Client::is_app_sync_live();
		$history            = get_option( 'sca_history', array() );
		$nonce              = wp_create_nonce( 'sca_nonce' );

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
					<strong>متصل به اپلیکیشن با کلید واحد:</strong> همگام‌سازی زنده برقرار است؛ در حالت پیش‌فرض متن قدیمی با محتوای جدید میکس و به‌صورت کاملاً تازه و بدون تکرار جایگزین می‌شود (تصاویر قبلی حفظ می‌شوند).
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
					<h3>انتخاب و پردازش لیستی / گروهی از طریق لینک دسته‌بندی یا لیست دسته‌ها</h3>
					<p class="description">لینک دسته‌بندی محصول یا بلاگ وردپرس را وارد کنید یا مستقیم از لیست دسته‌ها انتخاب نمایید. می‌توانید هر مورد را به‌صورت تکی باز کنید یا چند مورد را تیک بزنید و به‌صورت گروهی با حفظ ۱۰۰٪ محتوای قبلی تکمیل و آپلود نمایید.</p>

					<div style="margin-top:14px;padding:12px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;">
						<label class="sca-label" for="sca-browse-cat-url">لینک دسته‌بندی وردپرس (محصول یا مقاله)</label>
						<div class="sca-row">
							<input type="url" id="sca-browse-cat-url" class="sca-input" style="flex:1;direction:ltr;text-align:left;" placeholder="https://example.com/product-category/..." />
							<button type="button" id="sca-load-cat-url-btn" class="button button-primary">خواندن لیست دسته‌بندی</button>
						</div>
					</div>

					<div class="sca-row" style="margin-top:12px;">
						<div>
							<label class="sca-label" for="sca-browse-tax">یا انتخاب از نوع محتوا</label>
							<select id="sca-browse-tax">
								<?php if ( taxonomy_exists( 'product_cat' ) ) : ?>
									<option value="product_cat">محصولات ووکامرس</option>
								<?php endif; ?>
								<option value="category">مقالات وبلاگ</option>
							</select>
						</div>
						<div style="flex:1;min-width:220px;">
							<label class="sca-label" for="sca-browse-term">دسته‌بندی سایت</label>
							<select id="sca-browse-term" class="sca-input">
								<option value="0">همه دسته‌ها (نمایش تمام موارد)</option>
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
						<div style="min-width:180px;">
							<label class="sca-label" for="sca-browse-search">جستجو در عنوان</label>
							<input type="text" id="sca-browse-search" class="sca-input" placeholder="فیلتر عنوان..." />
						</div>
						<div style="align-self:flex-end;">
							<button type="button" id="sca-load-cat-btn" class="button">نمایش لیست</button>
						</div>
					</div>

					<div id="sca-browse-status" class="sca-status"></div>

					<div id="sca-batch-bar" style="display:none;margin-top:16px;padding:14px;background:#fff8f9;border:1px solid #f5c2cc;border-radius:8px;">
						<div class="sca-row" style="justify-content:space-between;margin-bottom:10px;">
							<div>
								<strong id="sca-batch-cat-title">لیست موارد</strong>
								<span id="sca-batch-selected-count" style="margin-right:10px;color:#b91c1c;font-weight:600;">۰ مورد انتخاب شده</span>
							</div>
							<div class="sca-row">
								<button type="button" id="sca-select-all-btn" class="button">انتخاب همه</button>
								<button type="button" id="sca-clear-all-btn" class="button">لغو انتخاب</button>
							</div>
						</div>

						<div class="sca-row" style="margin-bottom:10px;">
							<div>
								<label for="sca-batch-output-mode"><strong>قالب:</strong></label>
								<select id="sca-batch-output-mode">
									<option value="tiroojh_merged" <?php selected( $def_mode, 'tiroojh_merged' ); ?>>قالب یکپارچه تیروژ + پاراگراف تکمیلی</option>
									<option value="pure_paragraphs" <?php selected( $def_mode, 'pure_paragraphs' ); ?>>فقط پاراگراف خالص (&lt;p&gt;)</option>
								</select>
							</div>
							<div>
								<label for="sca-batch-merge-mode"><strong>نحوه ادغام:</strong></label>
								<select id="sca-batch-merge-mode">
									<option value="smart_merge" <?php selected( $def_merge, 'smart_merge' ); ?>>حذف متن قبلی + میکس و نگارش تازه (بدون تکرار)</option>
									<option value="merge_styled" <?php selected( $def_merge, 'merge_styled' ); ?>>حفظ متن قبلی در قاب جدا + بخش جدید</option>
									<option value="append_only" <?php selected( $def_merge, 'append_only' ); ?>>فقط الحاق به انتها</option>
								</select>
							</div>
							<div>
								<label for="sca-batch-para-count"><strong>پاراگراف:</strong></label>
								<select id="sca-batch-para-count">
									<option value="2" <?php selected( $def_para, 2 ); ?>>۲ پاراگراف (استاندارد سئو)</option>
									<option value="3" <?php selected( $def_para, 3 ); ?>>۳ پاراگراف</option>
								</select>
							</div>
							<div>
								<label for="sca-batch-status"><strong>وضعیت آپلود گروهی:</strong></label>
								<select id="sca-batch-status">
									<option value="draft" <?php selected( $def_status, 'draft' ); ?>>پیش‌نویس (Draft)</option>
									<option value="publish" <?php selected( $def_status, 'publish' ); ?>>انتشار فوری (Publish)</option>
									<option value="keep" <?php selected( $def_status, 'keep' ); ?>>حفظ وضعیت فعلی</option>
								</select>
							</div>
						</div>

						<div class="sca-row" style="margin-bottom:10px;">
							<input type="text" id="sca-batch-instruction" class="sca-input" style="flex:1;" placeholder="دستور مشترک برای تمام موارد انتخاب‌شده (اختیاری)..." />
							<label style="font-size:12px;"><input type="checkbox" id="sca-batch-analyze-images" <?php checked( $def_analyze_images, 1 ); ?> /> بررسی تصویر محصول توسط هوش مصنوعی (Vision)</label>
							<label style="font-size:12px;"><input type="checkbox" id="sca-batch-seo-meta" checked /> متادیسکریپشن سئو و نام انگلیسی</label>
							<label style="font-size:12px;"><input type="checkbox" id="sca-batch-short-desc" checked /> توضیح کوتاه ووکامرس</label>
						</div>

						<div class="sca-row">
							<button type="button" id="sca-run-batch-btn" class="button button-primary">تولید و آپلود گروهی موارد انتخاب‌شده</button>
							<button type="button" id="sca-stop-batch-btn" class="button" style="display:none;color:#b91c1c;">توقف عملیات گروهی</button>
							<span id="sca-batch-progress" style="font-size:12px;color:#334155;"></span>
						</div>
					</div>

					<div id="sca-browse-list" style="margin-top:16px;"></div>
				</div>
				<script>
				jQuery(function($){
					var loadedItems = [];
					var batchRunning = false;
					var batchStopRequested = false;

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

					function updateSelectedCount() {
						var count = $('.sca-item-check:checked').length;
						$('#sca-batch-selected-count').text(count + ' مورد انتخاب شده');
					}

					function setRowBadge(pid, text, color) {
						var el = $('#sca-row-state-' + pid);
						el.text(text).css({ color: color || '#334155', fontWeight: '600' });
					}

					var cardPayloads = {};

					function renderList(data) {
						loadedItems = data.items || [];
						var box = $('#sca-browse-list');
						if (!loadedItems.length) {
							$('#sca-batch-bar').hide();
							box.html('<p>موردی در این دسته‌بندی یافت نشد.</p>');
							return;
						}
						$('#sca-batch-cat-title').text((data.category_name || 'لیست موارد') + ' (' + loadedItems.length + ' مورد)');
						$('#sca-batch-bar').show();

						var html = '';
						loadedItems.forEach(function(item){
							var st = item.status === 'publish' ? 'منتشرشده' : 'پیش‌نویس';
							var openUrl = '<?php echo esc_js( admin_url( 'admin.php?page=seo-content-appender&prefill_url=' ) ); ?>' + encodeURIComponent(item.url);
							html += '<div class="sca-cat-item" style="flex-direction:column;align-items:stretch;" data-post-id="' + item.id + '">'
								+ '<div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;">'
								+ '<div style="display:flex;align-items:center;gap:12px;min-width:0;flex:1;">'
								+ '<input type="checkbox" class="sca-item-check" value="' + item.id + '" />'
								+ (item.thumb ? '<img class="sca-cat-thumb" loading="lazy" src="' + item.thumb + '" />' : '<div class="sca-cat-thumb"></div>')
								+ '<div style="min-width:0;"><strong>' + $('<div>').text(item.title).html() + '</strong>'
								+ '<div style="font-size:11px;color:#059669;direction:ltr;text-align:right;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:460px;">' + $('<div>').text(item.url).html() + '</div>'
								+ '<div style="font-size:12px;color:#64748b;margin-top:2px;">وضعیت: ' + st + ' · محتوای فعلی: ' + item.word_count + ' کلمه · <span id="sca-row-state-' + item.id + '">آماده</span></div></div>'
								+ '</div>'
								+ '<div class="sca-row" id="sca-card-actions-' + item.id + '" style="flex-shrink:0;">'
								+ '<button type="button" class="button button-primary sca-card-gen-btn" data-id="' + item.id + '">تولید محتوا</button>'
								+ '<a class="button" href="' + openUrl + '">تکمیل تکی</a>'
								+ '</div>'
								+ '</div>'
								+ '<div id="sca-card-body-' + item.id + '" style="display:none;margin-top:12px;padding-top:12px;border-top:1px solid #e2e8f0;"></div>'
								+ '</div>';
						});
						box.html(html);
						updateSelectedCount();
					}

					function renderCardPreview(item, genData, uploadedInfo) {
						cardPayloads[item.id] = { item: item, gen: genData };
						var actions = $('#sca-card-actions-' + item.id);
						actions.html(
							'<button type="button" class="button sca-card-upload-btn" data-id="' + item.id + '" data-status="draft" style="background:#eff6ff;border-color:#bfdbfe;color:#1d4ed8;">آپلود پیش‌نویس</button>'
							+ '<button type="button" class="button button-primary sca-card-upload-btn" data-id="' + item.id + '" data-status="publish">انتشار</button>'
							+ '<button type="button" class="button sca-card-copy-btn" data-id="' + item.id + '">کپی HTML</button>'
							+ '<button type="button" class="button sca-card-dl-btn" data-id="' + item.id + '">دانلود</button>'
							+ '<button type="button" class="button sca-card-gen-btn" data-id="' + item.id + '" style="color:#047857;border-color:#a7f3d0;">تولید مجدد</button>'
						);

						var bodyHtml = '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:10px;margin-bottom:10px;">'
							+ '<div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:10px;"><div style="font-size:11px;color:#64748b;">عنوان سئو (H1)</div><div style="font-weight:700;margin-top:4px;">' + $('<div>').text(item.title).html() + '</div></div>'
							+ '<div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:10px;"><div style="font-size:11px;color:#64748b;">نام انگلیسی (ارسال خودکار به product_en_name)</div><div style="font-family:Consolas,monospace;direction:ltr;text-align:left;margin-top:4px;">' + $('<div>').text(genData.englishName || '—').html() + '</div></div>'
							+ '</div>';

						if (genData.metaDescription) {
							bodyHtml += '<div style="background:#fff;border:1px solid #e2e8f0;border-radius:8px;padding:10px;margin-bottom:10px;font-size:12px;"><strong>متادیسکریپشن (' + genData.metaDescription.length + ' کاراکتر): </strong>' + $('<div>').text(genData.metaDescription).html() + '</div>';
						}

						if (genData.shortDescriptionHtml) {
							bodyHtml += '<div style="background:#fff;border:1px solid #93c5fd;border-radius:10px;padding:12px;margin-bottom:10px;">'
								+ '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">'
								+ '<strong style="color:#1d4ed8;font-size:12px;">توضیح کوتاه (ارسال خودکار در پیش‌نویس ووکامرس)</strong>'
								+ '<button type="button" class="button button-small sca-card-copy-short-btn" data-id="' + item.id + '">کپی</button>'
								+ '</div>'
								+ '<div>' + genData.shortDescriptionHtml + '</div>'
								+ '</div>';
						}

						if (uploadedInfo && uploadedInfo.permalink) {
							bodyHtml += '<div class="sca-status ok" style="display:block;margin-bottom:10px;">محتوای قبلی بررسی و بدون تکرار در قالب یکپارچه تیروژ ادغام شد (تصاویر قبلی حفظ شدند). '
								+ '<a target="_blank" style="margin-right:10px;font-weight:700;" href="' + uploadedInfo.permalink + '">مشاهده در سایت</a>'
								+ (uploadedInfo.edit_link ? ' · <a target="_blank" style="font-weight:700;" href="' + uploadedInfo.edit_link + '">ویرایش در پیشخوان وردپرس</a>' : '')
								+ '</div>';
						}

						bodyHtml += '<div class="sca-preview-box" style="max-height:360px;">' + (genData.html || '') + '</div>';
						$('#sca-card-body-' + item.id).html(bodyHtml).show();
					}

					function loadItems(useUrl) {
						var box = $('#sca-browse-list').html('<p>در حال دریافت لیست...</p>');
						$('#sca-browse-status').hide();
						var payload = {
							action: 'sca_get_category_items',
							nonce: '<?php echo esc_js( $nonce ); ?>',
							search: $('#sca-browse-search').val().trim()
						};
						if (useUrl) {
							var catUrl = $('#sca-browse-cat-url').val().trim();
							if (!catUrl) {
								$('#sca-browse-status').show().removeClass('ok').addClass('err').text('لطفاً لینک دسته‌بندی وردپرس را وارد کنید.');
								box.html('');
								return;
							}
							payload.category_url = catUrl;
						} else {
							payload.taxonomy = $('#sca-browse-tax').val();
							payload.term_id = $('#sca-browse-term').val();
						}
						$.post(ajaxurl, payload, function(res){
							if (!res.success) {
								$('#sca-batch-bar').hide();
								$('#sca-browse-status').show().removeClass('ok').addClass('err').text(res.data && res.data.message ? res.data.message : 'خطا در دریافت لیست دسته‌بندی');
								box.html('');
								return;
							}
							renderList(res.data || {});
						});
					}

					$(document).on('change', '.sca-item-check', updateSelectedCount);
					$('#sca-select-all-btn').on('click', function(){ $('.sca-item-check').prop('checked', true); updateSelectedCount(); });
					$('#sca-clear-all-btn').on('click', function(){ $('.sca-item-check').prop('checked', false); updateSelectedCount(); });
					$('#sca-load-cat-btn').on('click', function(){ loadItems(false); });
					$('#sca-load-cat-url-btn').on('click', function(){ loadItems(true); });

					function waitForJob(jobId, cb) {
						var attempts = 0;
						function tick() {
							attempts++;
							if (attempts > 55) { cb('زمان پاسخ اپلیکیشن به پایان رسید.', null); return; }
							setTimeout(function(){
								$.post(ajaxurl, {
									action: 'sca_check_job',
									nonce: '<?php echo esc_js( $nonce ); ?>',
									job_id: jobId
								}, function(res){
									if (!res.success) { cb(res.data && res.data.message ? res.data.message : 'خطا در تولید', null); return; }
									if (res.data.status === 'completed' && res.data.data) { cb(null, res.data.data); return; }
									tick();
								}).fail(function(){ cb('خطای شبکه هنگام بررسی وضعیت صف', null); });
							}, 1800);
						}
						tick();
					}

					function processSingleItem(item, autoStatus, done) {
						setRowBadge(item.id, 'در حال خواندن محتوای فعلی...', '#1d4ed8');
						$.post(ajaxurl, {
							action: 'sca_extract_url',
							nonce: '<?php echo esc_js( $nonce ); ?>',
							url: item.url
						}, function(exRes){
							if (!exRes.success || !exRes.data) {
								setRowBadge(item.id, 'خطا در خواندن: ' + (exRes.data && exRes.data.message ? exRes.data.message : ''), '#b91c1c');
								done(false);
								return;
							}
							var ex = exRes.data;
							setRowBadge(item.id, 'در حال بررسی و ادغام هوشمند محتوا...', '#7c3aed');
							$.post(ajaxurl, {
								action: 'sca_generate_content',
								nonce: '<?php echo esc_js( $nonce ); ?>',
								post_id: ex.post_id,
								url: ex.url,
								title: ex.title,
								keywords: ex.keywords,
								existing_content: ex.existing_content,
								instruction: $('#sca-batch-instruction').val(),
								paragraph_count: $('#sca-batch-para-count').val(),
								output_mode: $('#sca-batch-output-mode').val(),
								merge_mode: $('#sca-batch-merge-mode').val(),
								store_name: '<?php echo esc_js( $store_name ); ?>',
								content_type: ex.content_type,
								image_url: ex.image_url || '',
								image_urls: ex.image_urls || [],
								analyze_images: $('#sca-batch-analyze-images').is(':checked') ? 1 : 0,
								auto_upload_status: autoStatus,
								update_seo_meta: $('#sca-batch-seo-meta').is(':checked') ? 1 : 0,
								update_short_desc: $('#sca-batch-short-desc').is(':checked') ? 1 : 0
							}, function(genRes){
								if (!genRes.success) {
									setRowBadge(item.id, 'خطا: ' + (genRes.data && genRes.data.message ? genRes.data.message : 'نامشخص'), '#b91c1c');
									done(false);
									return;
								}
								if (genRes.data && genRes.data.queued && genRes.data.job_id) {
									waitForJob(genRes.data.job_id, function(err, jobData){
										if (err) {
											setRowBadge(item.id, 'خطا: ' + err, '#b91c1c');
											done(false);
										} else {
											var uploaded = jobData && jobData.auto_uploaded ? jobData.auto_uploaded : null;
											setRowBadge(item.id, uploaded ? 'ادغام و آپلود با موفقیت انجام شد' : 'تولید شد — آماده آپلود', '#15803d');
											if (jobData) { renderCardPreview(item, jobData, uploaded); }
											done(true);
										}
									});
									return;
								}
								var uploadedNow = genRes.data && genRes.data.auto_uploaded ? genRes.data.auto_uploaded : null;
								setRowBadge(item.id, uploadedNow ? 'ادغام و آپلود با موفقیت انجام شد' : 'تولید شد — آماده آپلود', '#15803d');
								if (genRes.data) { renderCardPreview(item, genRes.data, uploadedNow); }
								done(true);
							}).fail(function(){
								setRowBadge(item.id, 'خطای ارتباط با سرور تولید', '#b91c1c');
								done(false);
							});
						}).fail(function(){
							setRowBadge(item.id, 'خطای شبکه هنگام استخراج', '#b91c1c');
							done(false);
						});
					}

					// Per-Card Generate Button (Step 05 Workspace)
					$(document).on('click', '.sca-card-gen-btn', function(){
						if (batchRunning) return;
						var pid = parseInt($(this).data('id'), 10);
						var found = loadedItems.find(function(it){ return parseInt(it.id, 10) === pid; });
						if (!found) return;
						var btn = $(this).prop('disabled', true);
						processSingleItem(found, 'none', function(){
							btn.prop('disabled', false);
						});
					});

					// Per-Card Draft / Publish Upload Button
					$(document).on('click', '.sca-card-upload-btn', function(){
						var pid = parseInt($(this).data('id'), 10);
						var st = $(this).data('status') || 'draft';
						var entry = cardPayloads[pid];
						if (!entry || !entry.gen) return;
						var btn = $(this).prop('disabled', true);
						setRowBadge(pid, 'در حال ادغام و آپلود در وردپرس...', '#1d4ed8');
						$.post(ajaxurl, {
							action: 'sca_append_content',
							nonce: '<?php echo esc_js( $nonce ); ?>',
							post_id: pid,
							html: entry.gen.html,
							output_mode: entry.gen.output_mode || $('#sca-batch-output-mode').val(),
							merge_mode: $('#sca-batch-merge-mode').val(),
							post_status: st,
							meta_description: entry.gen.metaDescription || '',
							english_name: entry.gen.englishName || '',
							focus_keyword: (entry.gen.mainKeywords && entry.gen.mainKeywords[0]) ? entry.gen.mainKeywords[0] : '',
							short_description: entry.gen.shortDescriptionHtml || '',
							update_seo_meta: $('#sca-batch-seo-meta').is(':checked') ? 1 : 0,
							update_short_desc: $('#sca-batch-short-desc').is(':checked') ? 1 : 0
						}, function(res){
							btn.prop('disabled', false);
							if (!res.success) {
								setRowBadge(pid, 'خطا در آپلود: ' + (res.data && res.data.message ? res.data.message : ''), '#b91c1c');
								return;
							}
							setRowBadge(pid, st === 'publish' ? 'ادغام و منتشر شد' : 'ادغام و پیش‌نویس شد', '#15803d');
							renderCardPreview(entry.item, entry.gen, res.data);
						}).fail(function(){
							btn.prop('disabled', false);
							setRowBadge(pid, 'خطای شبکه هنگام آپلود', '#b91c1c');
						});
					});

					$(document).on('click', '.sca-card-copy-btn', function(){
						var entry = cardPayloads[parseInt($(this).data('id'), 10)];
						if (!entry || !entry.gen || !navigator.clipboard) return;
						var btn = $(this);
						navigator.clipboard.writeText(entry.gen.html || '').then(function(){
							btn.text('کپی شد');
							setTimeout(function(){ btn.text('کپی HTML'); }, 1500);
						});
					});

					$(document).on('click', '.sca-card-copy-short-btn', function(){
						var entry = cardPayloads[parseInt($(this).data('id'), 10)];
						if (!entry || !entry.gen || !navigator.clipboard) return;
						var btn = $(this);
						navigator.clipboard.writeText(entry.gen.shortDescriptionHtml || '').then(function(){
							btn.text('کپی شد');
							setTimeout(function(){ btn.text('کپی'); }, 1500);
						});
					});

					$(document).on('click', '.sca-card-dl-btn', function(){
						var entry = cardPayloads[parseInt($(this).data('id'), 10)];
						if (!entry || !entry.gen) return;
						var blob = new Blob([entry.gen.html || ''], { type: 'text/html;charset=utf-8' });
						var url = URL.createObjectURL(blob);
						var a = document.createElement('a');
						a.href = url;
						a.download = 'product-' + entry.item.id + '.html';
						document.body.appendChild(a);
						a.click();
						document.body.removeChild(a);
						URL.revokeObjectURL(url);
					});

					$('#sca-stop-batch-btn').on('click', function(){
						batchStopRequested = true;
						$('#sca-batch-progress').text('در حال توقف پس از اتمام مورد فعلی...');
					});

					$('#sca-run-batch-btn').on('click', function(){
						if (batchRunning) return;
						var selectedIds = $('.sca-item-check:checked').map(function(){ return parseInt($(this).val(), 10); }).get();
						if (!selectedIds.length) {
							$('#sca-browse-status').show().removeClass('ok').addClass('err').text('حداقل یک محصول یا مقاله را از لیست انتخاب کنید.');
							return;
						}
						var queue = loadedItems.filter(function(it){ return selectedIds.indexOf(parseInt(it.id, 10)) !== -1; });
						batchRunning = true;
						batchStopRequested = false;
						$('#sca-browse-status').hide();
						$('#sca-run-batch-btn').prop('disabled', true);
						$('#sca-stop-batch-btn').show();

						var idx = 0;
						var okCount = 0;
						var targetStatus = $('#sca-batch-status').val();
						function next() {
							if (batchStopRequested || idx >= queue.length) {
								batchRunning = false;
								$('#sca-run-batch-btn').prop('disabled', false);
								$('#sca-stop-batch-btn').hide();
								$('#sca-batch-progress').text('اتمام پردازش گروهی: ' + okCount + ' از ' + queue.length + ' مورد با موفقیت ادغام و آپلود شد.');
								return;
							}
							var current = queue[idx];
							$('#sca-batch-progress').text('در حال پردازش مورد ' + (idx + 1) + ' از ' + queue.length + ': ' + current.title);
							processSingleItem(current, targetStatus, function(success){
								if (success) okCount++;
								idx++;
								next();
							});
						}
						next();
					});

					loadItems(false);
				});
				</script>

			<?php elseif ( 'settings' === $active_tab ) : ?>
				<div class="sca-card">
					<h3>اتصال یکپارچه با یک کلید واحد + تنظیمات قالب تیروژ</h3>
					<p class="description">
						دقیقاً همین یک کلید باید هم در این کادر و هم در نوار بالای اپلیکیشن وارد شود. اگر بسته جدید نسخه ۲.۲.۰ را دانلود کرده‌اید، کلید به‌صورت خودکار جفت شده است.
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
									<option value="smart_merge" <?php selected( $def_merge, 'smart_merge' ); ?>>حذف متن قبلی + میکس و نگارش تازه (پیشنهاد سئو - بدون تکرار)</option>
									<option value="merge_styled" <?php selected( $def_merge, 'merge_styled' ); ?>>حفظ متن قبلی در قاب جدا + بخش جدید</option>
									<option value="append_only" <?php selected( $def_merge, 'append_only' ); ?>>فقط الحاق به انتهای متن قبلی</option>
								</select>
							</p>
							<p>
								<label class="sca-label" for="sca_default_paragraphs">تعداد پاراگراف تکمیلی</label>
								<select id="sca_default_paragraphs" name="sca_default_paragraphs">
									<option value="2" <?php selected( $def_para, 2 ); ?>>۲ پاراگراف (استاندارد سئو)</option>
									<option value="3" <?php selected( $def_para, 3 ); ?>>۳ پاراگراف</option>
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
						<p style="margin-top:8px;">
							<label style="font-weight:600;">
								<input type="checkbox" name="sca_analyze_images" value="1" <?php checked( $def_analyze_images, 1 ); ?> />
								تحلیل و بررسی خودکار تصویر محصول توسط هوش مصنوعی (Vision) هنگام نگارش محتوای سئو
							</label>
						</p>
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

						<div id="sca-meta-image-wrap" style="display:none;margin-bottom:14px;padding:10px 12px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;align-items:center;gap:12px;">
							<div id="sca-meta-images" style="display:flex;gap:8px;flex-wrap:wrap;"></div>
							<div style="font-size:12px;color:#334155;">
								<strong>تصاویر شناسایی‌شده محصول برای بررسی هوش مصنوعی:</strong>
								<div style="color:#64748b;margin-top:2px;">در صورت فعال بودن گزینه بررسی تصویر، مدل عکس محصول را می‌بیند تا رنگ، بسته‌بندی، حجم و جزئیات روی محصول را دقیق‌تر بنویسد.</div>
							</div>
						</div>

						<label class="sca-label" for="sca-instruction">۲. دستور شما برای نگارش و میکس محتوای تازه (در حالت پیش‌فرض متن قدیمی حذف و با محتوای جدید بدون تکرار بازنویسی می‌شود)</label>
						<textarea id="sca-instruction" rows="3" class="sca-input" placeholder="مثال: اطلاعات قبلی محصول را با ویژگی‌های جدید، ترکیبات موثر، روش مصرف و راهنمای خرید میکس کن و یک متن تازه بنویس."></textarea>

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
									<option value="smart_merge" <?php selected( $def_merge, 'smart_merge' ); ?>>حذف متن قبلی + میکس و نگارش تازه (بدون تکرار)</option>
									<option value="merge_styled" <?php selected( $def_merge, 'merge_styled' ); ?>>حفظ متن قبلی در قاب جدا + بخش جدید</option>
									<option value="append_only" <?php selected( $def_merge, 'append_only' ); ?>>فقط الحاق به انتها</option>
								</select>
							</div>
							<div>
								<label for="sca-para-count"><strong>پاراگراف تکمیلی:</strong></label>
								<select id="sca-para-count">
									<option value="2" <?php selected( $def_para, 2 ); ?>>۲ پاراگراف (استاندارد سئو)</option>
									<option value="3" <?php selected( $def_para, 3 ); ?>>۳ پاراگراف</option>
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
							<label><input type="checkbox" id="sca-opt-analyze-images" <?php checked( $def_analyze_images, 1 ); ?> /> بررسی و تحلیل تصویر محصول با هوش مصنوعی (تشخیص بسته‌بندی، رنگ، حجم و متن روی محصول)</label>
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
							' | عدم تکرار: ' + data.novelty + '%' +
							(data.visionUsed ? ' | تحلیل تصویر محصول: ' + (data.analyzedImagesCount || 1) + ' عکس بررسی شد' : '')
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
							var imgs = (currentData.image_urls && currentData.image_urls.length) ? currentData.image_urls : (currentData.image_url ? [currentData.image_url] : []);
							if (imgs.length) {
								var imgHtml = imgs.map(function(u){
									return '<img src="' + $('<div>').text(u).html() + '" style="width:52px;height:52px;object-fit:cover;border-radius:6px;border:1px solid #cbd5e1;" />';
								}).join('');
								$('#sca-meta-images').html(imgHtml);
								$('#sca-meta-image-wrap').css('display', 'flex');
							} else {
								$('#sca-meta-images').html('');
								$('#sca-meta-image-wrap').hide();
							}
							$('#sca-extracted-panel').show();
							$('#sca-preview-panel').hide();
							$('#sca-append-status').hide();
							showStatus('#sca-extract-status', true, 'اطلاعات نوشته/محصول خوانده شد. در حالت پیش‌فرض متن قدیمی حذف و با محتوای جدید میکس و بازنویسی می‌شود.');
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
							image_url: currentData.image_url || '',
							image_urls: currentData.image_urls || [],
							analyze_images: $('#sca-opt-analyze-images').is(':checked') ? 1 : 0,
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
							showStatus('#sca-append-status', true, 'محتوای تازه با موفقیت در صفحه ذخیره و بروزرسانی شد (وضعیت فعلی: ' + statusLabel(res.data.post_status) + ').');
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
Stable tag: 2.4.1
License: GPLv2 or later

نسخه یکپارچه ۲.۴.۱: حذف کامل متن قبلی محصول/مقاله و میکس با اطلاعات جدید برای نگارش محتوای کاملاً تازه و بدون تکرار (با حفظ تصاویر) + بررسی و تحلیل تصویر محصول (Vision) + آپلود خودکار نام انگلیسی محصول + میز کار کارت‌های محصول.
`;

  return [
    {
      path: 'seo-content-appender/seo-content-appender.php',
      title: 'seo-content-appender.php',
      description: 'فایل اصلی نسخه ۲.۴.۱، استایل فرانت‌اند قالب تیروژ، API نامحدود دسته‌بندی و صف همگام‌سازی',
      language: 'php',
      content: mainPluginPhp,
    },
    {
      path: 'seo-content-appender/includes/class-sca-extractor.php',
      title: 'includes/class-sca-extractor.php',
      description: 'استخراجگر لینک تکی + استخراج تصویر شاخص و گالری محصول + استخراجگر نامحدود دسته‌بندی وردپرس',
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
      description: 'کلاینت اتصال یکپارچه با کلید واحد، ارسال تصاویر محصول به هوش مصنوعی و همگام‌سازی زنده بدون خطای ۴۰۳',
      language: 'php',
      content: apiClientPhp,
    },
    {
      path: 'seo-content-appender/includes/class-sca-admin.php',
      title: 'includes/class-sca-admin.php',
      description: 'پنل مدیریت نسخه ۲.۴.۰ با گزینه تحلیل تصویر محصول (Vision)، پیش‌نمایش عکس محصول، آپلود خودکار نام انگلیسی در product_en_name، ادغام هوشمند بدون تکرار و میز کار کارت‌ها',
      language: 'php',
      content: adminPhp,
    },
    {
      path: 'seo-content-appender/readme.txt',
      title: 'readme.txt',
      description: 'مستندات استاندارد وردپرس نسخه ۲.۴.۰',
      language: 'txt',
      content: readmeTxt,
    },
  ];
}
