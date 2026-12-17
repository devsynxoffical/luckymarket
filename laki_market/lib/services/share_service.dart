import 'dart:io';

import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';
import 'package:share_plus/share_plus.dart';

import '../config/backend_config.dart';
import '../models/marketplace_models.dart';

typedef ShareInvoker = Future<ShareResult> Function(ShareParams params);

enum ShareOutcome { shared, dismissed, unavailable, error }

class ShareActionResult {
  const ShareActionResult({required this.outcome, this.errorMessage});

  final ShareOutcome outcome;
  final String? errorMessage;

  bool get isSuccess => outcome == ShareOutcome.shared;
}

/// Native platform share service powered by `share_plus`.
class ShareService {
  ShareService({ShareInvoker? invoker})
      : _invoker = invoker ?? SharePlus.instance.share;

  final ShareInvoker _invoker;

  static const String publicShareBaseUrl = String.fromEnvironment(
    'LAKI_SHARE_BASE_URL',
    defaultValue: 'https://lakkimarket.pk',
  );

  String _shareUrlFor(ListingItem item) {
    final api = BackendConfig.apiBaseUrl.trim().replaceAll(RegExp(r'/+$'), '');
    final base = api.startsWith('https://') ? api : publicShareBaseUrl;
    return '$base/listing/${item.id}';
  }

  /// Opens the native share sheet for a product listing, including Open Graph URL & cover preview.
  Future<ShareActionResult> shareListing(ListingItem item) async {
    final url = _shareUrlFor(item);
    final text = [
      '${item.title} — ${item.formattedPrice}',
      item.locationText,
      url,
    ].join('\n');

    final files = await _resolveShareFiles(item.images);
    return _invoke(
      ShareParams(
        text: text,
        subject: '${item.title} — ${item.formattedPrice}',
        files: files,
      ),
    );
  }

  /// Opens the native share sheet for sharing the Lakki Market application.
  Future<ShareActionResult> shareApp() {
    return _invoke(
      ShareParams(
        text:
            'Buy & Sell locally across Pakistan on Lakki Market!\nhttps://lakkimarket.pk',
        subject: 'Lakki Market — Buy & Sell Across Pakistan',
      ),
    );
  }

  Future<List<XFile>?> _resolveShareFiles(List<String> imagePaths) async {
    if (kIsWeb || imagePaths.isEmpty) return null;
    final first = imagePaths.first;
    try {
      if (!first.startsWith('assets/')) {
        final file = File(first);
        if (await file.exists()) {
          return [XFile(file.path)];
        }
        return null;
      }
      final bytes = await rootBundle.load(first);
      final dir = Directory.systemTemp;
      final ext = first.split('.').last;
      final tempFile = File('${dir.path}/share_listing_preview.$ext');
      await tempFile.writeAsBytes(bytes.buffer.asUint8List());
      return [XFile(tempFile.path)];
    } catch (_) {
      // Fallback cleanly to text+link share if temp file resolution is unavailable.
      return null;
    }
  }

  Future<ShareActionResult> _invoke(ShareParams params) async {
    try {
      final result = await _invoker(params);
      return switch (result.status) {
        ShareResultStatus.success =>
          const ShareActionResult(outcome: ShareOutcome.shared),
        ShareResultStatus.dismissed =>
          const ShareActionResult(outcome: ShareOutcome.dismissed),
        ShareResultStatus.unavailable =>
          const ShareActionResult(outcome: ShareOutcome.unavailable),
      };
    } catch (e) {
      return ShareActionResult(
        outcome: ShareOutcome.error,
        errorMessage: e.toString(),
      );
    }
  }
}
