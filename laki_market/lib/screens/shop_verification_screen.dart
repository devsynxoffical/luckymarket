import 'dart:io';

import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';

import '../models/shop_models.dart';
import '../state/app_state.dart';
import '../theme/app_colors.dart';

/// Shop Owner Identity Verification screen (CNIC Front, CNIC Back, Selfie).
/// Included with the PKR 300 monthly shop subscription — no extra fee.
class ShopVerificationScreen extends StatefulWidget {
  const ShopVerificationScreen({super.key});

  @override
  State<ShopVerificationScreen> createState() => _ShopVerificationScreenState();
}

class _ShopVerificationScreenState extends State<ShopVerificationScreen> {
  final _picker = ImagePicker();
  String _cnicFrontPath = '';
  String _cnicBackPath = '';
  String _selfiePath = '';
  bool _submitting = false;

  Future<void> _captureLivePhoto({
    required ValueChanged<String> onPicked,
    CameraDevice preferredCamera = CameraDevice.rear,
  }) async {
    final file = await _picker.pickImage(
      source: ImageSource.camera,
      preferredCameraDevice: preferredCamera,
      imageQuality: 85,
      maxWidth: 1600,
    );
    if (file != null && mounted) {
      setState(() => onPicked(file.path));
    }
  }

  void _submit(ShopModel shop) {
    if (_cnicFrontPath.trim().isEmpty ||
        _cnicBackPath.trim().isEmpty ||
        _selfiePath.trim().isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text(
            'Please upload CNIC Front, CNIC Back, and a clear Selfie.',
          ),
        ),
      );
      return;
    }

    setState(() => _submitting = true);
    final res = AppScope.of(context).submitShopVerification(
      shopId: shop.id,
      cnicFrontPath: _cnicFrontPath,
      cnicBackPath: _cnicBackPath,
      selfiePath: _selfiePath,
    );
    setState(() => _submitting = false);

    if (!res.success) {
      final msg = switch (res.errorKey) {
        'already_verified' => 'Your shop is already verified.',
        'verification_pending' =>
          'Your verification request is already pending review.',
        'public_url_not_allowed' =>
          'Documents must be uploaded securely, not via public URLs.',
        _ => 'Unable to submit verification documents.',
      };
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(msg)));
      return;
    }

    ScaffoldMessenger.of(context).showSnackBar(
      const SnackBar(
        content: Text(
          'Identity verification submitted. Admin review is now Pending.',
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final state = AppScope.of(context);
    final shop = state.myShop;
    if (shop == null) {
      return Scaffold(
        appBar: AppBar(title: const Text('Shop Verification')),
        body: const Center(
          child: Text('Only shop owners can request identity verification.'),
        ),
      );
    }

    final status = shop.verificationStatus;
    final canSubmit = status == ShopVerificationStatus.notSubmitted ||
        status == ShopVerificationStatus.rejected;
    final onSurfaceVariant = Theme.of(context).colorScheme.onSurfaceVariant;
    final dividerColor = Theme.of(context).dividerColor;

    final (statusLabel, statusColor) = switch (status) {
      ShopVerificationStatus.notSubmitted => ('Not Submitted', onSurfaceVariant),
      ShopVerificationStatus.pending => ('Pending Review', AppColors.mutedAmber),
      ShopVerificationStatus.verified => (
          'Verified',
          const Color(0xFF1D9BF0),
        ),
      ShopVerificationStatus.rejected => ('Rejected', AppColors.accentRed),
    };

    return Scaffold(
      appBar: AppBar(title: const Text('Shop Identity Verification')),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(16, 14, 16, 28),
        children: [
          Container(
            padding: const EdgeInsets.all(14),
            decoration: BoxDecoration(
              color: Theme.of(context).cardColor,
              borderRadius: BorderRadius.circular(12),
              border: Border.all(color: dividerColor),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Expanded(
                      child: Row(
                        children: [
                          Flexible(
                            child: Text(
                              shop.name,
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: const TextStyle(
                                fontSize: 16,
                                fontWeight: FontWeight.w700,
                              ),
                            ),
                          ),
                          if (shop.showVerifiedBadge) ...[
                            const SizedBox(width: 5),
                            const Icon(
                              Icons.verified,
                              size: 18,
                              color: Color(0xFF1D9BF0),
                            ),
                          ],
                        ],
                      ),
                    ),
                    Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 10,
                        vertical: 4,
                      ),
                      decoration: BoxDecoration(
                        color: statusColor.withValues(alpha: 0.14),
                        borderRadius: BorderRadius.circular(999),
                      ),
                      child: Text(
                        statusLabel,
                        style: TextStyle(
                          fontSize: 12,
                          fontWeight: FontWeight.w700,
                          color: statusColor,
                        ),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 8),
                Text(
                  'Included free with your PKR 300 monthly shop subscription. Documents are stored privately and never shown on your public profile.',
                  style: TextStyle(fontSize: 12.5, color: onSurfaceVariant),
                ),
                if (status == ShopVerificationStatus.rejected &&
                    shop.verificationRejectionReason != null &&
                    shop.verificationRejectionReason!.isNotEmpty) ...[
                  const SizedBox(height: 10),
                  Container(
                    width: double.infinity,
                    padding: const EdgeInsets.all(10),
                    decoration: BoxDecoration(
                      color: AppColors.accentRed.withValues(alpha: 0.08),
                      borderRadius: BorderRadius.circular(8),
                    ),
                    child: Text(
                      'Rejection Reason: ${shop.verificationRejectionReason}',
                      style: const TextStyle(
                        color: AppColors.accentRed,
                        fontSize: 12.5,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ),
                ],
              ],
            ),
          ),
          const SizedBox(height: 16),
          if (status == ShopVerificationStatus.verified)
            Container(
              padding: const EdgeInsets.all(16),
              decoration: BoxDecoration(
                color: const Color(0xFF1D9BF0).withValues(alpha: 0.08),
                borderRadius: BorderRadius.circular(12),
                border: Border.all(
                  color: const Color(0xFF1D9BF0).withValues(alpha: 0.3),
                ),
              ),
              child: const Row(
                children: [
                  Icon(Icons.verified, color: Color(0xFF1D9BF0), size: 28),
                  SizedBox(width: 12),
                  Expanded(
                    child: Text(
                      'Your shop identity is verified. The blue verification tick is now displayed beside your shop name.',
                      style: TextStyle(
                        fontSize: 13.5,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ),
                ],
              ),
            )
          else if (status == ShopVerificationStatus.pending)
            Container(
              padding: const EdgeInsets.all(16),
              decoration: BoxDecoration(
                color: AppColors.mutedAmber.withValues(alpha: 0.10),
                borderRadius: BorderRadius.circular(12),
                border: Border.all(
                  color: AppColors.mutedAmber.withValues(alpha: 0.35),
                ),
              ),
              child: const Row(
                children: [
                  Icon(
                    Icons.hourglass_top_rounded,
                    color: AppColors.mutedAmber,
                    size: 26,
                  ),
                  SizedBox(width: 12),
                  Expanded(
                    child: Text(
                      'Your CNIC and selfie are under review by an authorized administrator. You will be notified once reviewed.',
                      style: TextStyle(
                        fontSize: 13,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ),
                ],
              ),
            ),
          if (canSubmit) ...[
            _DocumentUploadTile(
              title: '1. CNIC Front Live Photo *',
              subtitle: 'Capture live camera photo of your CNIC front',
              path: _cnicFrontPath,
              onCaptureCamera: () => _captureLivePhoto(
                onPicked: (p) => _cnicFrontPath = p,
              ),
            ),
            const SizedBox(height: 12),
            _DocumentUploadTile(
              title: '2. CNIC Back Live Photo *',
              subtitle: 'Capture live camera photo of your CNIC back',
              path: _cnicBackPath,
              onCaptureCamera: () => _captureLivePhoto(
                onPicked: (p) => _cnicBackPath = p,
              ),
            ),
            const SizedBox(height: 12),
            _DocumentUploadTile(
              title: '3. Live User Selfie *',
              subtitle: 'Take a live front-camera selfie in good lighting',
              path: _selfiePath,
              onCaptureCamera: () => _captureLivePhoto(
                preferredCamera: CameraDevice.front,
                onPicked: (p) => _selfiePath = p,
              ),
            ),
            const SizedBox(height: 20),
            ElevatedButton.icon(
              onPressed: _submitting ? null : () => _submit(shop),
              icon: const Icon(Icons.verified_user_outlined),
              label: Text(
                _submitting
                    ? 'Submitting...'
                    : status == ShopVerificationStatus.rejected
                        ? 'Resubmit Verification'
                        : 'Submit for Verification',
              ),
            ),
          ],
        ],
      ),
    );
  }
}

class _DocumentUploadTile extends StatelessWidget {
  const _DocumentUploadTile({
    required this.title,
    required this.subtitle,
    required this.path,
    required this.onCaptureCamera,
  });

  final String title;
  final String subtitle;
  final String path;
  final VoidCallback onCaptureCamera;

  @override
  Widget build(BuildContext context) {
    final dividerColor = Theme.of(context).dividerColor;
    final onSurfaceVariant = Theme.of(context).colorScheme.onSurfaceVariant;
    final hasFile = path.trim().isNotEmpty;

    return Container(
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: Theme.of(context).cardColor,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(
          color: hasFile ? AppColors.primaryGreen : dividerColor,
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      title,
                      style: const TextStyle(
                        fontWeight: FontWeight.w700,
                        fontSize: 13.5,
                      ),
                    ),
                    const SizedBox(height: 2),
                    Text(
                      subtitle,
                      style: TextStyle(fontSize: 12, color: onSurfaceVariant),
                    ),
                  ],
                ),
              ),
              if (hasFile)
                const Icon(
                  Icons.check_circle,
                  color: AppColors.primaryGreen,
                  size: 20,
                ),
            ],
          ),
          if (hasFile && !kIsWeb && File(path).existsSync()) ...[
            const SizedBox(height: 10),
            ClipRRect(
              borderRadius: BorderRadius.circular(8),
              child: Image.file(
                File(path),
                height: 110,
                width: double.infinity,
                fit: BoxFit.cover,
              ),
            ),
          ],
          const SizedBox(height: 10),
          SizedBox(
            width: double.infinity,
            child: OutlinedButton.icon(
              onPressed: onCaptureCamera,
              icon: const Icon(Icons.camera_alt_outlined, size: 17),
              label: Text(
                hasFile ? 'Retake Live Photo' : 'Capture Live Photo (Camera)',
              ),
            ),
          ),
        ],
      ),
    );
  }
}

/// Normal User Identity Verification screen (CNIC Front, CNIC Back, Live Selfie).
/// Verified identity is automatically reused if the user later creates a shop.
class UserVerificationScreen extends StatefulWidget {
  const UserVerificationScreen({super.key});

  @override
  State<UserVerificationScreen> createState() => _UserVerificationScreenState();
}

class _UserVerificationScreenState extends State<UserVerificationScreen> {
  final _picker = ImagePicker();
  String _cnicFrontPath = '';
  String _cnicBackPath = '';
  String _selfiePath = '';
  bool _submitting = false;

  Future<void> _captureLivePhoto({
    required ValueChanged<String> onPicked,
    CameraDevice preferredCamera = CameraDevice.rear,
  }) async {
    final file = await _picker.pickImage(
      source: ImageSource.camera,
      preferredCameraDevice: preferredCamera,
      imageQuality: 85,
      maxWidth: 1600,
    );
    if (file != null && mounted) {
      setState(() => onPicked(file.path));
    }
  }

  void _submit() {
    if (_cnicFrontPath.trim().isEmpty ||
        _cnicBackPath.trim().isEmpty ||
        _selfiePath.trim().isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text(
            'Please capture CNIC Front, CNIC Back, and a live Selfie.',
          ),
        ),
      );
      return;
    }

    setState(() => _submitting = true);
    final res = AppScope.of(context).submitUserVerification(
      cnicFrontPath: _cnicFrontPath,
      cnicBackPath: _cnicBackPath,
      selfiePath: _selfiePath,
    );
    setState(() => _submitting = false);

    if (!res.success) {
      final msg = switch (res.errorKey) {
        'already_verified' => 'Your identity is already verified.',
        'verification_pending' =>
          'Your verification request is already pending review.',
        'public_url_not_allowed' =>
          'Documents must be uploaded securely, not via public URLs.',
        _ => 'Unable to submit verification documents.',
      };
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(msg)));
      return;
    }

    ScaffoldMessenger.of(context).showSnackBar(
      const SnackBar(
        content: Text(
          'Identity verification submitted. Admin review is now Pending.',
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final state = AppScope.of(context);
    final status = state.userVerificationStatus;
    final canSubmit = status == ShopVerificationStatus.notSubmitted ||
        status == ShopVerificationStatus.rejected;
    final onSurfaceVariant = Theme.of(context).colorScheme.onSurfaceVariant;
    final dividerColor = Theme.of(context).dividerColor;

    final (statusLabel, statusColor) = switch (status) {
      ShopVerificationStatus.notSubmitted => ('Not Submitted', onSurfaceVariant),
      ShopVerificationStatus.pending => ('Pending Review', AppColors.mutedAmber),
      ShopVerificationStatus.verified => (
          'Verified',
          const Color(0xFF1D9BF0),
        ),
      ShopVerificationStatus.rejected => ('Rejected', AppColors.accentRed),
    };

    return Scaffold(
      appBar: AppBar(title: const Text('Identity Verification')),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(16, 14, 16, 28),
        children: [
          Container(
            padding: const EdgeInsets.all(14),
            decoration: BoxDecoration(
              color: Theme.of(context).cardColor,
              borderRadius: BorderRadius.circular(12),
              border: Border.all(color: dividerColor),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Expanded(
                      child: Row(
                        children: [
                          Flexible(
                            child: Text(
                              state.userName,
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: const TextStyle(
                                fontSize: 16,
                                fontWeight: FontWeight.w700,
                              ),
                            ),
                          ),
                          if (state.isUserIdentityVerified) ...[
                            const SizedBox(width: 5),
                            const Icon(
                              Icons.verified,
                              size: 18,
                              color: Color(0xFF1D9BF0),
                            ),
                          ],
                        ],
                      ),
                    ),
                    Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 10,
                        vertical: 4,
                      ),
                      decoration: BoxDecoration(
                        color: statusColor.withValues(alpha: 0.14),
                        borderRadius: BorderRadius.circular(999),
                      ),
                      child: Text(
                        statusLabel,
                        style: TextStyle(
                          fontSize: 12,
                          fontWeight: FontWeight.w700,
                          color: statusColor,
                        ),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 8),
                Text(
                  'A blue tick confirms identity verification and is automatically linked if you create a shop. Documents are stored privately.',
                  style: TextStyle(fontSize: 12.5, color: onSurfaceVariant),
                ),
                if (status == ShopVerificationStatus.rejected &&
                    state.userVerificationRejectionReason != null &&
                    state.userVerificationRejectionReason!.isNotEmpty) ...[
                  const SizedBox(height: 10),
                  Container(
                    width: double.infinity,
                    padding: const EdgeInsets.all(10),
                    decoration: BoxDecoration(
                      color: AppColors.accentRed.withValues(alpha: 0.08),
                      borderRadius: BorderRadius.circular(8),
                    ),
                    child: Text(
                      'Rejection Reason: ${state.userVerificationRejectionReason}',
                      style: const TextStyle(
                        color: AppColors.accentRed,
                        fontSize: 12.5,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ),
                ],
              ],
            ),
          ),
          const SizedBox(height: 16),
          if (status == ShopVerificationStatus.verified)
            Container(
              padding: const EdgeInsets.all(16),
              decoration: BoxDecoration(
                color: const Color(0xFF1D9BF0).withValues(alpha: 0.08),
                borderRadius: BorderRadius.circular(12),
                border: Border.all(
                  color: const Color(0xFF1D9BF0).withValues(alpha: 0.3),
                ),
              ),
              child: const Row(
                children: [
                  Icon(Icons.verified, color: Color(0xFF1D9BF0), size: 28),
                  SizedBox(width: 12),
                  Expanded(
                    child: Text(
                      'Your identity is verified. The blue verification tick is displayed beside your profile name.',
                      style: TextStyle(
                        fontSize: 13.5,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ),
                ],
              ),
            )
          else if (status == ShopVerificationStatus.pending)
            Container(
              padding: const EdgeInsets.all(16),
              decoration: BoxDecoration(
                color: AppColors.mutedAmber.withValues(alpha: 0.10),
                borderRadius: BorderRadius.circular(12),
                border: Border.all(
                  color: AppColors.mutedAmber.withValues(alpha: 0.35),
                ),
              ),
              child: const Row(
                children: [
                  Icon(
                    Icons.hourglass_top_rounded,
                    color: AppColors.mutedAmber,
                    size: 26,
                  ),
                  SizedBox(width: 12),
                  Expanded(
                    child: Text(
                      'Your CNIC and selfie are under review by an authorized administrator.',
                      style: TextStyle(
                        fontSize: 13,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ),
                ],
              ),
            ),
          if (canSubmit) ...[
            _DocumentUploadTile(
              title: '1. CNIC Front Live Photo *',
              subtitle: 'Capture live camera photo of your CNIC front',
              path: _cnicFrontPath,
              onCaptureCamera: () => _captureLivePhoto(
                onPicked: (p) => _cnicFrontPath = p,
              ),
            ),
            const SizedBox(height: 12),
            _DocumentUploadTile(
              title: '2. CNIC Back Live Photo *',
              subtitle: 'Capture live camera photo of your CNIC back',
              path: _cnicBackPath,
              onCaptureCamera: () => _captureLivePhoto(
                onPicked: (p) => _cnicBackPath = p,
              ),
            ),
            const SizedBox(height: 12),
            _DocumentUploadTile(
              title: '3. Live User Selfie *',
              subtitle: 'Take a live front-camera selfie in good lighting',
              path: _selfiePath,
              onCaptureCamera: () => _captureLivePhoto(
                preferredCamera: CameraDevice.front,
                onPicked: (p) => _selfiePath = p,
              ),
            ),
            const SizedBox(height: 20),
            ElevatedButton.icon(
              onPressed: _submitting ? null : _submit,
              icon: const Icon(Icons.verified_user_outlined),
              label: Text(
                _submitting
                    ? 'Submitting...'
                    : status == ShopVerificationStatus.rejected
                        ? 'Resubmit Verification'
                        : 'Submit for Verification',
              ),
            ),
          ],
        ],
      ),
    );
  }
}
