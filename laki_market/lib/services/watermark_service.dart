import 'dart:async';
import 'dart:io';
import 'dart:math' as math;
import 'dart:ui' as ui;

import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

/// Permanently embeds a single subtle diagonal Laki Market logo watermark
/// onto product listing images before upload (logo only, no text).
abstract final class WatermarkService {
  static const double watermarkOpacity = 0.10; // Subtle 10% semi-transparent watermark
  static const double watermarkAngleRadians = -35 * math.pi / 180; // bottom-left to top-right
  static const String logoAssetPath = 'assets/images/watermark_logo.png';
  static final Set<String> _processedPaths = <String>{};

  static Future<ui.Image> _decodeImage(Uint8List bytes) {
    final completer = Completer<ui.Image>();
    ui.decodeImageFromList(bytes, completer.complete);
    return completer.future;
  }

  /// Embeds ONLY ONE centered diagonal watermark line across [imagePath],
  /// preserving original image dimensions and quality.
  static Future<String> applyProductWatermark(String imagePath) async {
    if (kIsWeb ||
        imagePath.isEmpty ||
        imagePath.startsWith('assets/') ||
        imagePath.startsWith('http') ||
        _processedPaths.contains(imagePath) ||
        imagePath.contains('lm_wm_')) {
      return imagePath;
    }

    try {
      final file = File(imagePath);
      if (!await file.exists()) return imagePath;

      final bytes = await file.readAsBytes();
      if (bytes.isEmpty) return imagePath;

      final original = await _decodeImage(bytes);
      final width = original.width;
      final height = original.height;
      if (width <= 0 || height <= 0) {
        original.dispose();
        return imagePath;
      }

      ui.Image? logo;
      try {
        final logoData = await rootBundle.load(logoAssetPath);
        logo = await _decodeImage(logoData.buffer.asUint8List());
      } catch (_) {
        logo = null;
      }

      final recorder = ui.PictureRecorder();
      final canvas = Canvas(
        recorder,
        Rect.fromLTWH(0, 0, width.toDouble(), height.toDouble()),
      );

      // Draw original product image untouched at full dimensions.
      canvas.drawImage(original, Offset.zero, Paint());

      // Draw ONE centered diagonal logo watermark rotated ~35 deg (bottom-left to top-right).
      // Logo only — no text, brand name, or extra symbol.
      if (logo != null) {
        final minDim = math.min(width, height).toDouble();
        final logoSize = (minDim * 0.42).clamp(80.0, 380.0);
        final aspect = logo.width / math.max(1, logo.height);
        final drawW = aspect >= 1 ? logoSize : logoSize * aspect;
        final drawH = aspect >= 1 ? logoSize / aspect : logoSize;

        canvas.save();
        canvas.translate(width / 2, height / 2);
        canvas.rotate(watermarkAngleRadians);

        final logoRect = Rect.fromCenter(
          center: Offset.zero,
          width: drawW,
          height: drawH,
        );
        final logoSrc = Rect.fromLTWH(
          0,
          0,
          logo.width.toDouble(),
          logo.height.toDouble(),
        );
        final logoPaint = Paint()
          ..color = Colors.white.withValues(alpha: watermarkOpacity)
          ..filterQuality = FilterQuality.high;
        canvas.drawImageRect(logo, logoSrc, logoRect, logoPaint);
        canvas.restore();
      }

      final picture = recorder.endRecording();
      final watermarked = await picture.toImage(width, height);
      final byteData =
          await watermarked.toByteData(format: ui.ImageByteFormat.png);

      original.dispose();
      logo?.dispose();
      watermarked.dispose();

      if (byteData == null) return imagePath;

      final outPath =
          '${Directory.systemTemp.path}${Platform.pathSeparator}lm_wm_${DateTime.now().microsecondsSinceEpoch}.png';
      final outFile = File(outPath);
      await outFile.writeAsBytes(byteData.buffer.asUint8List(), flush: true);
      _processedPaths.add(outFile.path);
      return outFile.path;
    } catch (_) {
      return imagePath;
    }
  }
}
