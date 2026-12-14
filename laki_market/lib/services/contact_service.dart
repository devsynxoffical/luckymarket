import 'package:url_launcher/url_launcher.dart';

typedef UrlLauncherFn = Future<bool> Function(Uri uri, {LaunchMode mode});
typedef CanLaunchUrlFn = Future<bool> Function(Uri uri);

class ContactActionResult {
  const ContactActionResult({
    required this.success,
    this.errorKey,
    this.launchedUri,
  });

  final bool success;
  final String? errorKey;
  final Uri? launchedUri;
}

/// Handles Call, WhatsApp, and social link launching using `url_launcher`.
class ContactService {
  ContactService({
    UrlLauncherFn? launcher,
    CanLaunchUrlFn? canLaunch,
  })  : _launcher = launcher ?? _defaultLauncher,
        _canLaunch = canLaunch ?? canLaunchUrl;

  final UrlLauncherFn _launcher;
  final CanLaunchUrlFn _canLaunch;

  static Future<bool> _defaultLauncher(Uri uri, {LaunchMode mode = LaunchMode.platformDefault}) {
    return launchUrl(uri, mode: mode);
  }

  /// Formats a Pakistani or international phone number into E.164 digits
  /// suitable for `https://wa.me/<digits>` or `tel:+<digits>`.
  /// Returns `null` if the input has too few digits.
  static String? formatInternationalDigits(String rawPhone) {
    final trimmed = rawPhone.trim();
    if (trimmed.isEmpty) return null;

    var digits = trimmed.replaceAll(RegExp(r'[^0-9]'), '');
    if (digits.isEmpty) return null;

    if (digits.startsWith('00')) {
      digits = digits.substring(2);
    } else if (digits.startsWith('0')) {
      digits = '92${digits.substring(1)}';
    } else if (digits.length == 10 && digits.startsWith('3')) {
      digits = '92$digits';
    }

    if (digits.length < 10) return null;
    return digits;
  }

  static Uri? buildTelUri(String rawPhone) {
    final digits = formatInternationalDigits(rawPhone);
    if (digits == null) return null;
    return Uri(scheme: 'tel', path: '+$digits');
  }

  static Uri? buildWhatsAppUri(String rawPhone, {String? message}) {
    final digits = formatInternationalDigits(rawPhone);
    if (digits == null) return null;
    return Uri.https(
      'wa.me',
      '/$digits',
      message != null && message.trim().isNotEmpty ? {'text': message.trim()} : null,
    );
  }

  Future<ContactActionResult> callPhone(String? rawPhone) async {
    if (rawPhone == null || rawPhone.trim().isEmpty) {
      return const ContactActionResult(success: false, errorKey: 'not_configured');
    }
    final uri = buildTelUri(rawPhone);
    if (uri == null) {
      return const ContactActionResult(success: false, errorKey: 'invalid_phone');
    }
    return _openUri(uri, fallbackErrorKey: 'call_unavailable');
  }

  Future<ContactActionResult> openWhatsApp(String? rawPhone, {String? message}) async {
    if (rawPhone == null || rawPhone.trim().isEmpty) {
      return const ContactActionResult(success: false, errorKey: 'not_configured');
    }
    final uri = buildWhatsAppUri(rawPhone, message: message);
    if (uri == null) {
      return const ContactActionResult(success: false, errorKey: 'invalid_phone');
    }
    return _openUri(
      uri,
      mode: LaunchMode.externalApplication,
      fallbackErrorKey: 'whatsapp_unavailable',
    );
  }

  Future<ContactActionResult> openExternalLink(String? rawUrl) async {
    if (rawUrl == null || rawUrl.trim().isEmpty) {
      return const ContactActionResult(success: false, errorKey: 'not_configured');
    }
    final uri = Uri.tryParse(rawUrl.trim());
    if (uri == null || (!uri.isScheme('https') && !uri.isScheme('http'))) {
      return const ContactActionResult(success: false, errorKey: 'link_unavailable');
    }
    return _openUri(
      uri,
      mode: LaunchMode.externalApplication,
      fallbackErrorKey: 'link_unavailable',
    );
  }

  Future<ContactActionResult> openMapLocation({
    double? latitude,
    double? longitude,
    required String addressQuery,
  }) async {
    final query = (latitude != null && longitude != null)
        ? '$latitude,$longitude'
        : addressQuery.trim();
    if (query.isEmpty) {
      return const ContactActionResult(
        success: false,
        errorKey: 'location_unavailable',
      );
    }
    final uri = Uri.https(
      'www.google.com',
      '/maps/search/',
      {'api': '1', 'query': query},
    );
    return _openUri(
      uri,
      mode: LaunchMode.externalApplication,
      fallbackErrorKey: 'location_unavailable',
    );
  }

  Future<ContactActionResult> _openUri(
    Uri uri, {
    LaunchMode mode = LaunchMode.platformDefault,
    required String fallbackErrorKey,
  }) async {
    try {
      final supported = await _canLaunch(uri);
      if (!supported) {
        return ContactActionResult(success: false, errorKey: fallbackErrorKey);
      }
      final launched = await _launcher(uri, mode: mode);
      if (!launched) {
        return ContactActionResult(success: false, errorKey: fallbackErrorKey);
      }
      return ContactActionResult(success: true, launchedUri: uri);
    } catch (_) {
      return ContactActionResult(success: false, errorKey: fallbackErrorKey);
    }
  }
}
