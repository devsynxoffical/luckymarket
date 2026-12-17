import 'dart:io';
import 'dart:typed_data';
import 'dart:ui' as ui;

import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:path_provider/path_provider.dart';

import '../theme/app_colors.dart';

/// Pure-Flutter OLX-style interactive Cover Photo adjust/crop dialog.
/// Allows panning and zooming inside a card-aspect preview frame and exports
/// the adjusted region as a JPEG/PNG file for crisp Home card previews.
class CoverPhotoCropDialog extends StatefulWidget {
  const CoverPhotoCropDialog({super.key, required this.imagePath});

  final String imagePath;

  static Future<String?> show(BuildContext context, String imagePath) {
    return showDialog<String>(
      context: context,
      barrierDismissible: false,
      builder: (_) => CoverPhotoCropDialog(imagePath: imagePath),
    );
  }

  @override
  State<CoverPhotoCropDialog> createState() => _CoverPhotoCropDialogState();
}

class _CoverPhotoCropDialogState extends State<CoverPhotoCropDialog> {
  final GlobalKey _boundaryKey = GlobalKey();
  final TransformationController _transformCtrl = TransformationController();
  double _scale = 1.0;
  bool _saving = false;

  @override
  void dispose() {
    _transformCtrl.dispose();
    super.dispose();
  }

  void _setScale(double newScale) {
    setState(() {
      _scale = newScale.clamp(1.0, 3.0);
      final current = _transformCtrl.value.clone();
      final tx = current.getTranslation();
      _transformCtrl.value = Matrix4.identity()
        ..translateByDouble(tx.x, tx.y, 0.0, 1.0)
        ..scaleByDouble(_scale, _scale, 1.0, 1.0);
    });
  }

  Future<void> _applyCrop() async {
    if (_saving) return;
    setState(() => _saving = true);
    try {
      final boundary = _boundaryKey.currentContext?.findRenderObject()
          as RenderRepaintBoundary?;
      if (boundary == null) {
        if (mounted) Navigator.of(context).pop();
        return;
      }
      final image = await boundary.toImage(pixelRatio: 3.0);
      final byteData = await image.toByteData(format: ui.ImageByteFormat.png);
      if (byteData == null) {
        if (mounted) Navigator.of(context).pop();
        return;
      }
      final Uint8List pngBytes = byteData.buffer.asUint8List();
      final dir = await getTemporaryDirectory();
      final outPath =
          '${dir.path}/laki_cover_${DateTime.now().millisecondsSinceEpoch}.png';
      await File(outPath).writeAsBytes(pngBytes, flush: true);
      if (mounted) Navigator.of(context).pop(outPath);
    } catch (_) {
      if (mounted) Navigator.of(context).pop();
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final file = File(widget.imagePath);
    return Dialog(
      insetPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 24),
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
      child: Padding(
        padding: const EdgeInsets.all(14),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            const Text(
              'Adjust Cover Photo',
              style: TextStyle(fontSize: 16, fontWeight: FontWeight.w700),
            ),
            const SizedBox(height: 4),
            Text(
              'Drag & zoom to fit how your ad card preview looks.',
              style: TextStyle(
                fontSize: 12,
                color: Theme.of(context).colorScheme.onSurfaceVariant,
              ),
            ),
            const SizedBox(height: 12),
            AspectRatio(
              aspectRatio: 4 / 3,
              child: Container(
                decoration: BoxDecoration(
                  color: Colors.black,
                  borderRadius: BorderRadius.circular(10),
                  border: Border.all(
                    color: AppColors.primaryGreen,
                    width: 1.5,
                  ),
                ),
                clipBehavior: Clip.antiAlias,
                child: RepaintBoundary(
                  key: _boundaryKey,
                  child: InteractiveViewer(
                    transformationController: _transformCtrl,
                    minScale: 1.0,
                    maxScale: 3.0,
                    boundaryMargin: const EdgeInsets.all(60),
                    child: Center(
                      child: file.existsSync()
                          ? Image.file(file, fit: BoxFit.cover)
                          : Image.asset(widget.imagePath, fit: BoxFit.cover),
                    ),
                  ),
                ),
              ),
            ),
            const SizedBox(height: 8),
            Row(
              children: [
                const Icon(Icons.zoom_out, size: 18),
                Expanded(
                  child: Slider(
                    value: _scale,
                    min: 1.0,
                    max: 3.0,
                    activeColor: AppColors.primaryGreen,
                    onChanged: _setScale,
                  ),
                ),
                const Icon(Icons.zoom_in, size: 18),
              ],
            ),
            const SizedBox(height: 6),
            Row(
              children: [
                Expanded(
                  child: OutlinedButton(
                    onPressed: _saving ? null : () => Navigator.of(context).pop(),
                    child: const Text('Cancel'),
                  ),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: ElevatedButton(
                    onPressed: _saving ? null : _applyCrop,
                    child: Text(_saving ? 'Saving...' : 'Apply'),
                  ),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}
