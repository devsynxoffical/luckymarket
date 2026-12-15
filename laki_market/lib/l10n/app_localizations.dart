import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';

/// Centralized English (LTR) & Urdu (RTL) localization for Lakki Market.
class AppLocalizations {
  AppLocalizations(this.locale);

  final Locale locale;

  bool get isUrdu => locale.languageCode == 'ur';

  static AppLocalizations of(BuildContext context) {
    return Localizations.of<AppLocalizations>(context, AppLocalizations) ??
        AppLocalizations(const Locale('en'));
  }

  static const List<Locale> supportedLocales = [
    Locale('en'),
    Locale('ur'),
  ];

  static const LocalizationsDelegate<AppLocalizations> delegate =
      _AppLocalizationsDelegate();

  String t(String key) {
    final map = isUrdu ? _ur : _en;
    return map[key] ?? _en[key] ?? key;
  }

  // Convenience getters
  String get appName => t('app_name');
  String get navHome => t('nav_home');
  String get navExplore => t('nav_explore');
  String get navShop => t('nav_shop');
  String get navCreatePost => t('nav_create_post');
  String get navChat => t('nav_chat');
  String get navProfile => t('nav_profile');

  static const Map<String, String> _en = {
    'app_name': 'Lakki Market',
    'splash_tagline': 'Buy & Sell Across Pakistan',
    'splash_lang_hint': 'English · اردو',

    // Onboarding
    'skip': 'Skip',
    'next': 'Next',
    'get_started': 'Get Started',
    'browse_as_guest': 'Browse as Guest',
    'onboard_1_title': 'Buy and sell in your area',
    'onboard_1_desc':
        'Browse motorcycles, cars, phones, tractors, and property near you. Call or message sellers directly with one tap.',
    'onboard_2_title': 'Direct call & message',
    'onboard_2_desc':
        'Connect directly with local buyers and sellers in Lakki Marwat and across Pakistan with zero middlemen.',
    'onboard_3_title': 'Post your ad in seconds',
    'onboard_3_desc':
        'Snap photos, set your price, and reach thousands of nearby buyers in just a few taps.',

    // Auth
    'sign_in_title': 'Sign in to Lakki Market',
    'sign_in_subtitle': 'Save listings, post ads, and chat with sellers.',
    'email': 'Email',
    'email_hint': 'you@gmail.com',
    'password': 'Password',
    'password_hint': 'Enter your password',
    'forgot_password': 'Forgot Password?',
    'sign_in': 'Sign In',
    'or_continue_with': 'or continue with',
    'google': 'Google',
    'facebook': 'Facebook',
    'new_to_app': 'New to Lakki Market? ',
    'create_account': 'Create Account',
    'continue_guest': 'Continue as Guest (Browse & Share)',
    'full_name': 'Full name',
    'full_name_hint': 'e.g., Tariq Mahmood',
    'mobile_number': 'Mobile number',
    'mobile_hint': '0300-5551234',
    'password_min_hint': 'At least 8 characters',
    'confirm_password': 'Confirm password',
    'reenter_password': 'Re-enter password',
    'verification_note':
        'We may send a verification link to your email. No SMS OTP required.',
    'already_have_account': 'Already have an account? ',
    'reset_password': 'Reset Password',
    'forgot_your_password': 'Forgot your password?',
    'reset_desc':
        'Enter the email address linked to your Lakki Market account and we will send you a password reset link.',
    'send_reset_link': 'Send Reset Link',
    'reset_sent': 'Password reset link sent to',

    // Validation
    'err_valid_email': 'Enter a valid email address',
    'err_enter_password': 'Enter your password',
    'err_enter_name': 'Enter your full name',
    'err_valid_phone': 'Enter a valid mobile number',
    'err_password_length': 'Password must be at least 8 characters',
    'err_password_match': 'Passwords do not match',
    'err_product_title': 'Please enter a product title',
    'err_valid_price': 'Please enter a valid price in PKR',

    // Bottom Navigation
    'nav_home': 'Home',
    'nav_explore': 'Explore',
    'nav_shop': 'Shop',
    'nav_create_post': 'Create Post',
    'nav_chat': 'Chat',
    'nav_profile': 'Profile',
    'search_shops_hint': 'Search shops...',
    'no_shops_found': 'No shops found',
    'create_your_shop': 'Create Your Shop',
    'my_shop': 'My Shop',
    'edit_shop': 'Edit Shop',
    'chat_seller': 'Chat Seller',
    'call_seller': 'Call Seller',
    'shop_products': 'Products',
    'no_shop_products': 'No products in this shop yet.',

    // Home & Location
    'search_hint': 'Search cars, mobiles, tractors, property...',
    'categories': 'Categories',
    'see_all': 'See all',
    'recently_viewed': 'Recently Viewed',
    'view_all': 'View all',
    'latest_near': 'Latest near',
    'latest_all_pk': 'Latest across Pakistan',
    'newest_first': 'Newest first',
    'all_pakistan': 'All',
    'select_location': 'Select Location',
    'use_gps': 'Use Current GPS Location',
    'reset_location': 'Reset to All',
    'manual_location': 'Choose Manually',
    'province': 'Province',
    'district': 'District',
    'area': 'Area',
    'apply_location': 'Apply Location',
    'gps_detecting': 'Detecting your GPS location...',

    // Actions
    'share': 'Share',
    'save': 'Save',
    'saved': 'Saved',
    'call': 'Call',
    'whatsapp': 'WhatsApp',
    'featured': 'Featured',
    'negotiable': 'Negotiable',
    'login_required_contact': 'Please sign in to view or contact the seller.',
    'whatsapp_unavailable': 'WhatsApp is not installed or could not be opened.',
    'dialer_unavailable': 'Phone dialer could not be opened on this device.',
    'link_unavailable': 'Could not open link on this device.',

    // Explore & Search
    'explore': 'Explore',
    'explore_search_hint': 'Search title, category, keywords, location...',
    'filters': 'Filters',
    'filter_listings': 'Filter Listings',
    'results': 'results',
    'category': 'Category',
    'posting_date': 'Posting Date',
    'min_price': 'Min Price (PKR)',
    'max_price': 'Max Price (PKR)',
    'active_listings': 'Active Listings',
    'sold_listings': 'Sold Listings',
    'clear_filters': 'Clear Filters',
    'apply_filters': 'Apply Filters',
    'matching_listings': 'Matching Listings',
    'recent_searches': 'Recent Searches',
    'clear_history': 'Clear History',
    'no_listings_found': 'No listings found',
    'no_listings_msg':
        'Try clearing your filters or searching in All Pakistan.',
    'error_loading': 'Could not load listings',
    'error_loading_msg': 'Please check your internet connection and try again.',
    'retry': 'Retry',

    // Listing Details
    'listing_details': 'Listing Details',
    'description': 'Description',
    'view_posts': 'View Posts',
    'login_to_view_contact': 'Sign in to call or WhatsApp seller',

    // Create Post
    'buy_sell': 'Buy & Sell',
    'sell_item': 'Sell an item',
    'announcement': 'Announcement',
    'wanted_notice': 'Wanted or notice',
    'free_posts_remaining': 'of 5 free posts remaining.',
    'after_free_posts':
        'After 5 free posts, each post is Rs. 50 via manual WhatsApp verification.',
    'product_photos': 'Product Photos',
    'added': 'added',
    'camera': 'Camera',
    'gallery': 'Gallery',
    'product_title': 'Product title',
    'product_title_hint': 'e.g., Honda CG 125 2023',
    'price_pkr': 'Price (PKR)',
    'price_negotiable': 'Price is negotiable',
    'desc_hint': 'Condition, model year, and any details buyers should know...',
    'contact_number': 'Contact number',
    'same_whatsapp': 'Same number on WhatsApp',
    'publish_post': 'Publish Post',
    'publish_announcement': 'Publish Announcement',
    'announcement_preview': 'Announcement Preview',
    'card_bg_color': 'Card background color',
    'add_image_optional': 'Add Image (Optional)',
    'uploading_post': 'Publishing post...',

    // Chats & Block/Report
    'chats': 'Chats',
    'no_chats': 'No conversations yet',
    'no_chats_msg':
        'Tap Chat on any listing to start messaging sellers directly.',
    'online': 'Online',
    'today': 'Today',
    'type_message': 'Type a message...',
    'block_user': 'Block User',
    'unblock_user': 'Unblock',
    'report_user': 'Report User',
    'block_confirm_title': 'Block this user?',
    'block_confirm_msg':
        'You will no longer receive messages from this user. You can unblock them later from Settings.',
    'blocked_banner': 'You blocked this user. Unblock in Settings to chat.',
    'report_reason': 'Select a reason',
    'report_details': 'Additional details (optional)',
    'submit_report': 'Submit Report',
    'report_submitted': 'Report submitted for admin review.',
    'reason_fraud': 'Fraud',
    'reason_fake': 'Fake Listing',
    'reason_harassment': 'Harassment',
    'reason_spam': 'Spam',
    'reason_inappropriate': 'Inappropriate Content',
    'reason_other': 'Other',

    // Notifications
    'notifications': 'Notifications',
    'mark_all_read': 'Mark all read',

    // Profile & Sub-screens
    'profile': 'Profile',
    'guest_user': 'Guest User',
    'sign_in_prompt': 'Sign in to post & chat',
    'edit': 'Edit',
    'my_posts': 'My Posts',
    'saved_posts': 'Saved Posts',
    'sold_items': 'Sold Items',
    'language': 'Language',
    'theme': 'Theme',
    'settings': 'Settings',
    'help_support': 'Help and Support',
    'privacy_policy': 'Privacy Policy',
    'about_app': 'About Lakki Market',
    'blocked_users': 'Blocked Users',
    'logout': 'Logout',
    'edit_profile': 'Edit Profile',
    'change_photo': 'Change Photo',
    'save_changes': 'Save Changes',

    // My Posts
    'all': 'All',
    'active': 'Active',
    'pending_payment': 'Pending Payment',
    'pending_approval': 'Pending Approval',
    'draft': 'Draft',
    'rejected': 'Rejected',
    'sold': 'Sold',
    'edit_post': 'Edit Post',
    'mark_as_sold': 'Mark as Sold',
    'mark_sold_confirm': 'Mark this item as Sold? It will be removed from Home and active search.',
    'delete_post': 'Delete Post',
    'delete_confirm': 'Are you sure you want to delete this listing?',
    'cancel': 'Cancel',
    'confirm': 'Confirm',
    'delete': 'Delete',
    'send_proof_whatsapp': 'Send Proof on WhatsApp',
    'rs50_instruction':
        'Send your Rs. 50 payment proof and a screenshot of this post to Admin on WhatsApp for approval.',
    'sold_archive_note':
        'Sold items are hidden from the Home feed and Active search, and remain archived here for reference.',

    // Settings, Language, Theme
    'appearance_theme': 'Appearance / Theme',
    'light_mode': 'Light Mode',
    'light_mode_sub': 'Bright white cards for daylight',
    'dark_mode': 'Dark Mode',
    'dark_mode_sub': 'Easy on the eyes at night',
    'system_default': 'System Default',
    'system_default_sub': 'Match your Android device setting',
    'apply_theme': 'Apply Theme',
    'save_language': 'محفوظ کریں / Save',
    'choose_language': 'Select Language',

    // Help & Support
    'support_subtitle':
        'Reach Lakki Market support directly using the owner-configured channels below.',
    'contact_whatsapp': 'Chat on WhatsApp',
    'contact_call': 'Call Support',
    'visit_facebook': 'Facebook Page',
    'visit_instagram': 'Instagram Profile',
    'other_social': 'Other Social Link',
    'not_configured': 'Not configured by owner yet',

    // Privacy Policy
    'privacy_last_updated': 'Last updated: December 2026',
    'privacy_contact_btn': 'Contact Support for Privacy Questions',

    // Share, Notifications & Forms
    'share_app': 'Share Application',
    'share_app_sub': 'Invite friends to Lakki Market',
    'share_unavailable': 'Unable to open share sheet on this device.',
    'notifications_toggle': 'Notifications',
    'notifications_toggle_sub': 'Receive message and post status alerts',
    'phone_hint': 'Mobile number',
    'confirm_password_hint': 'Confirm password',
    'enter_name_error': 'Enter your full name',
    'enter_phone_error': 'Enter a valid mobile number',
    'password_length_error': 'Password must be at least 8 characters',
    'passwords_mismatch_error': 'Passwords do not match',
  };

  static const Map<String, String> _ur = {
    'app_name': 'لکی مارکیٹ',
    'splash_tagline': 'پاکستان بھر میں خریدیں اور بیچیں',
    'splash_lang_hint': 'English · اردو',

    // Onboarding
    'skip': 'چھوڑیں',
    'next': 'اگلا',
    'get_started': 'شروع کریں',
    'browse_as_guest': 'مہمان کے طور پر دیکھیں',
    'onboard_1_title': 'اپنے علاقے میں خریدیں اور بیچیں',
    'onboard_1_desc':
        'اپنے قریب موٹر سائیکل، گاڑیاں، موبائل، ٹریکٹر اور جائیداد دیکھیں۔ ایک ٹیپ سے براہِ راست کال یا میسج کریں۔',
    'onboard_2_title': 'براہِ راست کال اور میسج',
    'onboard_2_desc':
        'لکی مروت اور پورے پاکستان میں خریداروں اور بیچنے والوں سے بغیر کسی ایجنٹ کے رابطہ کریں۔',
    'onboard_3_title': 'سیکنڈوں میں اشتہار لگائیں',
    'onboard_3_desc':
        'تصاویر بنائیں، قیمت درج کریں اور اپنے قریبی ہزاروں خریداروں تک پہنچیں۔',

    // Auth
    'sign_in_title': 'لکی مارکیٹ میں سائن ان کریں',
    'sign_in_subtitle': 'اشتہارات محفوظ کریں، پوسٹ لگائیں اور چیٹ کریں۔',
    'email': 'ای میل',
    'email_hint': 'you@gmail.com',
    'password': 'پاس ورڈ',
    'password_hint': 'اپنا پاس ورڈ درج کریں',
    'forgot_password': 'پاس ورڈ بھول گئے؟',
    'sign_in': 'سائن ان',
    'or_continue_with': 'یا جاری رکھیں',
    'google': 'گوگل',
    'facebook': 'فیس بک',
    'new_to_app': 'لکی مارکیٹ پر نئے ہیں؟ ',
    'create_account': 'اکاؤنٹ بنائیں',
    'continue_guest': 'مہمان کے طور پر جاری رکھیں',
    'full_name': 'پورا نام',
    'full_name_hint': 'مثال: طارق محمود',
    'mobile_number': 'موبائل نمبر',
    'mobile_hint': '0300-5551234',
    'password_min_hint': 'کم از کم 8 حروف',
    'confirm_password': 'پاس ورڈ کی تصدیق کریں',
    'reenter_password': 'پاس ورڈ دوبارہ درج کریں',
    'verification_note':
        'ہم آپ کے ای میل پر تصدیقی لنک بھیج سکتے ہیں۔ ایس ایم ایس او ٹی پی کی ضرورت نہیں۔',
    'already_have_account': 'پہلے سے اکاؤنٹ ہے؟ ',
    'reset_password': 'پاس ورڈ ری سیٹ کریں',
    'forgot_your_password': 'پاس ورڈ بھول گئے؟',
    'reset_desc':
        'اپنے لکی مارکیٹ اکاؤنٹ سے منسلک ای میل درج کریں، ہم آپ کو ری سیٹ لنک بھیج دیں گے۔',
    'send_reset_link': 'ری سیٹ لنک بھیجیں',
    'reset_sent': 'پاس ورڈ ری سیٹ لنک بھیج دیا گیا:',

    // Validation
    'err_valid_email': 'درست ای میل ایڈریس درج کریں',
    'err_enter_password': 'اپنا پاس ورڈ درج کریں',
    'err_enter_name': 'اپنا پورا نام درج کریں',
    'err_valid_phone': 'درست موبائل نمبر درج کریں',
    'err_password_length': 'پاس ورڈ کم از کم 8 حروف کا ہونا چاہیے',
    'err_password_match': 'پاس ورڈ آپس میں نہیں ملتے',
    'err_product_title': 'براہِ کرم پروڈکٹ کا عنوان درج کریں',
    'err_valid_price': 'براہِ کرم درست قیمت درج کریں',

    // Bottom Navigation
    'nav_home': 'ہوم',
    'nav_explore': 'تلاش',
    'nav_shop': 'دکان',
    'nav_create_post': 'پوسٹ بنائیں',
    'nav_chat': 'چیٹ',
    'nav_profile': 'پروفائل',
    'search_shops_hint': 'دکانیں تلاش کریں...',
    'no_shops_found': 'کوئی دکان نہیں ملی',
    'create_your_shop': 'اپنی دکان بنائیں',
    'my_shop': 'میری دکان',
    'edit_shop': 'دکان میں ترمیم کریں',
    'chat_seller': 'فروشندہ سے چیٹ کریں',
    'call_seller': 'فروشندہ کو کال کریں',
    'shop_products': 'مصنوعات',
    'no_shop_products': 'اس دکان میں ابھی کوئی پروڈکٹ نہیں ہے۔',

    // Home & Location
    'search_hint': 'گاڑیاں، موبائل، ٹریکٹر، جائیداد تلاش کریں...',
    'categories': 'اقسام',
    'see_all': 'سب دیکھیں',
    'recently_viewed': 'حال ہی میں دیکھے گئے',
    'view_all': 'سب دیکھیں',
    'latest_near': 'قریبی تازہ اشتہارات:',
    'latest_all_pk': 'پاکستان بھر کے تازہ اشتہارات',
    'newest_first': 'نئے پہلے',
    'all_pakistan': 'تمام',
    'select_location': 'مقام منتخب کریں',
    'use_gps': 'موجودہ جی پی ایس مقام استعمال کریں',
    'reset_location': 'پورے پاکستان پر ری سیٹ کریں',
    'manual_location': 'خود منتخب کریں',
    'province': 'صوبہ',
    'district': 'ضلع',
    'area': 'علاقہ',
    'apply_location': 'مقام لاگو کریں',
    'gps_detecting': 'جی پی ایس مقام معلوم کیا جا رہا ہے...',

    // Actions
    'share': 'شیئر',
    'save': 'محفوظ',
    'saved': 'محفوظ شدہ',
    'call': 'کال',
    'whatsapp': 'واٹس ایپ',
    'featured': 'نمایاں',
    'negotiable': 'مذاکرات ممکن',
    'login_required_contact': 'بیچنے والے سے رابطے کے لیے پہلے سائن ان کریں۔',
    'whatsapp_unavailable': 'واٹس ایپ انسٹال نہیں یا کھل نہیں سکا۔',
    'dialer_unavailable': 'اس ڈیوائس پر فون ڈائلر نہیں کھل سکا۔',
    'link_unavailable': 'یہ لنک اس ڈیوائس پر نہیں کھل سکا۔',

    // Explore & Search
    'explore': 'تلاش',
    'explore_search_hint': 'نام، قسم، الفاظ یا مقام تلاش کریں...',
    'filters': 'فلٹرز',
    'filter_listings': 'اشتہارات فلٹر کریں',
    'results': 'نتائج',
    'category': 'قسم',
    'posting_date': 'تاریخ اشاعت',
    'min_price': 'کم از کم قیمت',
    'max_price': 'زیادہ سے زیادہ قیمت',
    'active_listings': 'فعال اشتہارات',
    'sold_listings': 'فروخت شدہ',
    'clear_filters': 'فلٹرز صاف کریں',
    'apply_filters': 'فلٹرز لگائیں',
    'matching_listings': 'ملتے جلتے اشتہارات',
    'recent_searches': 'حالیہ تلاش',
    'clear_history': 'تاریخ صاف کریں',
    'no_listings_found': 'کوئی اشتہار نہیں ملا',
    'no_listings_msg': 'فلٹرز صاف کریں یا پورے پاکستان میں تلاش کریں۔',
    'error_loading': 'اشتہارات لوڈ نہیں ہو سکے',
    'error_loading_msg': 'انٹرنیٹ کنکشن چیک کریں اور دوبارہ کوشش کریں۔',
    'retry': 'دوبارہ کوشش',

    // Listing Details
    'listing_details': 'اشتہار کی تفصیلات',
    'description': 'تفصیل',
    'view_posts': 'پوسٹس دیکھیں',
    'login_to_view_contact': 'نمبر دیکھنے یا کال کرنے کے لیے سائن ان کریں',

    // Create Post
    'buy_sell': 'خرید و فروخت',
    'sell_item': 'چیز بیچیں',
    'announcement': 'اعلان',
    'wanted_notice': 'مطلوب یا نوٹس',
    'free_posts_remaining': 'مفت پوسٹس باقی ہیں (کل 5 میں سے)۔',
    'after_free_posts':
        '5 مفت پوسٹس کے بعد ہر پوسٹ کی فیس 50 روپے واٹس ایپ تصدیق کے ذریعے ہوگی۔',
    'product_photos': 'پروڈکٹ کی تصاویر',
    'added': 'شامل',
    'camera': 'کیمرہ',
    'gallery': 'گیلری',
    'product_title': 'پروڈکٹ کا عنوان',
    'product_title_hint': 'مثال: ہونڈا سی جی 125 2023',
    'price_pkr': 'قیمت (روپے)',
    'price_negotiable': 'قیمت میں کمی بیشی ہو سکتی ہے',
    'desc_hint': 'حالت، ماڈل سال اور خریداروں کے لیے ضروری تفصیلات...',
    'contact_number': 'رابطہ نمبر',
    'same_whatsapp': 'واٹس ایپ پر بھی یہی نمبر ہے',
    'publish_post': 'پوسٹ شائع کریں',
    'publish_announcement': 'اعلان شائع کریں',
    'announcement_preview': 'اعلان کا پیش نظارہ',
    'card_bg_color': 'کارڈ کا رنگ',
    'add_image_optional': 'تصویر شامل کریں (اختیاری)',
    'uploading_post': 'پوسٹ شائع ہو رہی ہے...',

    // Chats & Block/Report
    'chats': 'چیٹس',
    'no_chats': 'ابھی کوئی گفتگو نہیں',
    'no_chats_msg': 'بیچنے والے سے بات کرنے کے لیے کسی بھی اشتہار پر چیٹ دبائیں۔',
    'online': 'آن لائن',
    'today': 'آج',
    'type_message': 'پیغام لکھیں...',
    'block_user': 'صارف کو بلاک کریں',
    'unblock_user': 'ان بلاک کریں',
    'report_user': 'صارف کی رپورٹ کریں',
    'block_confirm_title': 'کیا اس صارف کو بلاک کریں؟',
    'block_confirm_msg':
        'آپ کو اس صارف سے مزید پیغامات نہیں آئیں گے۔ آپ سیٹنگز سے بعد میں ان بلاک کر سکتے ہیں۔',
    'blocked_banner': 'آپ نے اس صارف کو بلاک کر دیا ہے۔ چیٹ کے لیے سیٹنگز سے ان بلاک کریں۔',
    'report_reason': 'وجہ منتخب کریں',
    'report_details': 'مزید تفصیلات (اختیاری)',
    'submit_report': 'رپورٹ جمع کروائیں',
    'report_submitted': 'رپورٹ ایڈمن کے جائزے کے لیے جمع ہو گئی ہے۔',
    'reason_fraud': 'دھوکہ دہی',
    'reason_fake': 'جعلی اشتہار',
    'reason_harassment': 'ہراسانی',
    'reason_spam': 'اسپام',
    'reason_inappropriate': 'نامناسب مواد',
    'reason_other': 'دیگر',

    // Notifications
    'notifications': 'اطلاعات',
    'mark_all_read': 'سب پڑھا ہوا نشان زد کریں',

    // Profile & Sub-screens
    'profile': 'پروفائل',
    'guest_user': 'مہمان صارف',
    'sign_in_prompt': 'پوسٹ اور چیٹ کے لیے سائن ان کریں',
    'edit': 'ترمیم',
    'my_posts': 'میری پوسٹس',
    'saved_posts': 'محفوظ پوسٹس',
    'sold_items': 'فروخت شدہ اشیاء',
    'language': 'زبان',
    'theme': 'تھیم',
    'settings': 'سیٹنگز',
    'help_support': 'مدد اور سپورٹ',
    'privacy_policy': 'رازداری کی پالیسی',
    'about_app': 'لکی مارکیٹ کے بارے میں',
    'blocked_users': 'بلاک شدہ صارفین',
    'logout': 'لاگ آؤٹ',
    'edit_profile': 'پروفائل میں ترمیم',
    'change_photo': 'تصویر تبدیل کریں',
    'save_changes': 'تبدیلیاں محفوظ کریں',

    // My Posts
    'all': 'سب',
    'active': 'فعال',
    'pending_payment': 'ادائیگی باقی',
    'pending_approval': 'منظوری باقی',
    'draft': 'ڈرافٹ',
    'rejected': 'مسترد',
    'sold': 'فروخت شدہ',
    'edit_post': 'ترمیم کریں',
    'mark_as_sold': 'فروخت شدہ نشان زد کریں',
    'mark_sold_confirm':
        'کیا آپ اسے فروخت شدہ قرار دینا چاہتے ہیں؟ یہ ہوم فیڈ اور تلاش سے ہٹ جائے گا۔',
    'delete_post': 'پوسٹ حذف کریں',
    'delete_confirm': 'کیا آپ واقعی یہ اشتہار حذف کرنا چاہتے ہیں؟',
    'cancel': 'منسوخ',
    'confirm': 'تصدیق کریں',
    'delete': 'حذف کریں',
    'send_proof_whatsapp': 'واٹس ایپ پر ثبوت بھیجیں',
    'rs50_instruction':
        'منظوری کے لیے 50 روپے ادائیگی کا ثبوت اور پوسٹ کا اسکرین شاٹ ایڈمن کو واٹس ایپ پر بھیجیں۔',
    'sold_archive_note':
        'فروخت شدہ اشیاء ہوم فیڈ اور فعال تلاش سے چھپا دی جاتی ہیں اور یہاں محفوظ رہتی ہیں۔',

    // Settings, Language, Theme
    'appearance_theme': 'ظاہری شکل / تھیم',
    'light_mode': 'لائٹ موڈ',
    'light_mode_sub': 'دن کے وقت کے لیے روشن سفید کارڈز',
    'dark_mode': 'ڈارک موڈ',
    'dark_mode_sub': 'رات کے وقت آنکھوں کے لیے آرام دہ',
    'system_default': 'سسٹم ڈیفالٹ',
    'system_default_sub': 'اینڈرائیڈ ڈیوائس کی سیٹنگ کے مطابق',
    'apply_theme': 'تھیم لاگو کریں',
    'save_language': 'محفوظ کریں / Save',
    'choose_language': 'زبان منتخب کریں',

    // Help & Support
    'support_subtitle':
        'مالک کی فراہم کردہ معلومات کے ذریعے لکی مارکیٹ سپورٹ سے براہِ راست رابطہ کریں۔',
    'contact_whatsapp': 'واٹس ایپ پر بات کریں',
    'contact_call': 'سپورٹ کو کال کریں',
    'visit_facebook': 'فیس بک پیج',
    'visit_instagram': 'انسٹاگرام پروفائل',
    'other_social': 'دیگر سوشل لنک',
    'not_configured': 'مالک کی طرف سے ابھی شامل نہیں کیا گیا',

    // Privacy Policy
    'privacy_last_updated': 'آخری اپ ڈیٹ: دسمبر 2026',
    'privacy_contact_btn': 'رازداری کے سوالات کے لیے سپورٹ سے رابطہ کریں',

    // Share, Notifications & Forms
    'share_app': 'ایپ شیئر کریں',
    'share_app_sub': 'دوستوں کو لکی مارکیٹ پر مدعو کریں',
    'share_unavailable': 'اس ڈیوائس پر شیئر مینو دستیاب نہیں ہے۔',
    'notifications_toggle': 'اطلاعات (Notifications)',
    'notifications_toggle_sub': 'پیغامات اور اشتہار کی حالت کی اطلاعات حاصل کریں',
    'phone_hint': 'موبائل نمبر',
    'confirm_password_hint': 'پاس ورڈ کی تصدیق کریں',
    'enter_name_error': 'اپنا پورا نام درج کریں',
    'enter_phone_error': 'درست موبائل نمبر درج کریں',
    'password_length_error': 'پاس ورڈ کم از کم 8 حروف کا ہونا چاہیے',
    'passwords_mismatch_error': 'پاس ورڈ آپس میں نہیں ملتے',
  };
}

class _AppLocalizationsDelegate
    extends LocalizationsDelegate<AppLocalizations> {
  const _AppLocalizationsDelegate();

  @override
  bool isSupported(Locale locale) => ['en', 'ur'].contains(locale.languageCode);

  @override
  Future<AppLocalizations> load(Locale locale) {
    return SynchronousFuture<AppLocalizations>(AppLocalizations(locale));
  }

  @override
  bool shouldReload(_AppLocalizationsDelegate old) => false;
}
