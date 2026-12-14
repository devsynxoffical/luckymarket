import 'dart:io';

import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:image_picker/image_picker.dart';
import 'package:video_player/video_player.dart';

import '../config/backend_config.dart';
import '../data/marketplace_categories.dart';
import '../data/pakistan_locations.dart';
import '../l10n/app_localizations.dart';
import '../models/marketplace_models.dart';
import '../services/backend_service.dart';
import '../services/location_service.dart';
import '../state/app_state.dart';
import '../theme/app_colors.dart';
import '../widgets/main_widgets.dart';
import '../widgets/video_player_box.dart';
import 'category_selection_screen.dart';
import 'profile_sub_screens.dart';

/// Create Post screen for product & vehicle listings (English & Urdu).
class CreatePostScreen extends StatefulWidget {
  const CreatePostScreen({
    super.key,
    this.editingListing,
    this.onPublished,
    this.onPickFromCamera,
    this.onPickFromGallery,
    this.onPickVideoFromCamera,
    this.onPickVideoFromGallery,
  });

  final ListingItem? editingListing;
  final VoidCallback? onPublished;
  final Future<String?> Function()? onPickFromCamera;
  final Future<List<String>> Function()? onPickFromGallery;
  final Future<String?> Function()? onPickVideoFromCamera;
  final Future<String?> Function()? onPickVideoFromGallery;

  @override
  State<CreatePostScreen> createState() => _CreatePostScreenState();
}

class _CreatePostScreenState extends State<CreatePostScreen> {
  final ImagePicker _picker = ImagePicker();
  bool _isUploading = false;
  double _uploadProgress = 0;

  // Listing controllers
  final _titleController = TextEditingController();
  final _titleUrController = TextEditingController();
  final _priceController = TextEditingController(text: '285000');
  final _descriptionController = TextEditingController();
  final _descriptionUrController = TextEditingController();
  final _areaController = TextEditingController(text: 'Lakki City');
  final _phoneController = TextEditingController(text: '0300-5551234');
  final _whatsappController = TextEditingController();
  String _category = 'Motorcycles';
  String _subcategory =
      MarketplaceCategories.subcategoriesFor('Motorcycles').first;
  String _province = 'KPK';
  String _district = 'Lakki Marwat';
  bool _negotiable = true;
  bool _sameWhatsApp = true;
  bool _useCurrentLocation = false;
  bool _detectingLocation = false;
  double? _latitude;
  double? _longitude;
  final List<String> _photos = [];
  String? _videoPath;
  int? _videoDurationSeconds;

  bool get _isEditing => widget.editingListing != null;

  @override
  void initState() {
    super.initState();
    final item = widget.editingListing;
    if (item != null) {
      _titleController.text =
          item.title.isNotEmpty ? item.title : (item.titleUr ?? '');
      _titleUrController.text = item.titleUr ?? '';
      _priceController.text = item.pricePkr.toString();
      _descriptionController.text = item.description.isNotEmpty
          ? item.description
          : (item.descriptionUr ?? '');
      _descriptionUrController.text = item.descriptionUr ?? '';
      _areaController.text = item.area;
      _phoneController.text = item.sellerPhone;
      _whatsappController.text = item.whatsappPhone ?? '';
      _sameWhatsApp = item.sameAsContactWhatsapp;
      _latitude = item.latitude;
      _longitude = item.longitude;
      _category = MarketplaceCategories.visualCategories
              .any((c) => c.name == item.category)
          ? item.category
          : 'Other';
      final subs = MarketplaceCategories.subcategoriesFor(_category);
      _subcategory =
          item.subcategory != null && subs.contains(item.subcategory)
              ? item.subcategory!
              : subs.first;
      _province = PakistanLocations.selectableProvinces.contains(item.province)
          ? item.province
          : _province;
      final districts = PakistanLocations.districtsFor(_province);
      _district = districts.contains(item.district)
          ? item.district
          : (districts.isNotEmpty ? districts.first : item.district);
      _negotiable = item.isNegotiable;
      _photos.addAll(item.images);
      _videoPath = item.videoUrl;
      _videoDurationSeconds = item.videoDurationSeconds;
    }
  }

  @override
  void dispose() {
    _titleController.dispose();
    _titleUrController.dispose();
    _priceController.dispose();
    _descriptionController.dispose();
    _descriptionUrController.dispose();
    _areaController.dispose();
    _phoneController.dispose();
    _whatsappController.dispose();
    super.dispose();
  }

  void _showError(String message) {
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(content: Text(message), backgroundColor: AppColors.accentRed),
    );
  }

  Future<void> _toggleUseCurrentLocation(bool? checked) async {
    final enabled = checked ?? false;
    if (!enabled) {
      setState(() => _useCurrentLocation = false);
      return;
    }

    setState(() {
      _useCurrentLocation = true;
      _detectingLocation = true;
    });

    final state = AppScope.of(context);
    final result = await state.detectLocationViaGps();
    if (!mounted) return;
    setState(() => _detectingLocation = false);

    if (result.isSuccess && result.area != null) {
      final area = result.area!;
      final provinces = PakistanLocations.selectableProvinces;
      final nextProvince =
          provinces.contains(area.province) ? area.province : _province;
      final districts = PakistanLocations.districtsFor(nextProvince);
      final nextDistrict = districts.contains(area.district)
          ? area.district
          : (districts.isNotEmpty ? districts.first : area.district);
      setState(() {
        _province = nextProvince;
        _district = nextDistrict;
        _areaController.text = area.name;
        _latitude = area.latitude;
        _longitude = area.longitude;
      });
      return;
    }

    setState(() => _useCurrentLocation = false);
    if (result.status == LocationFetchStatus.gpsDisabled) {
      final shouldOpen = await showDialog<bool>(
        context: context,
        builder: (ctx) => AlertDialog.adaptive(
          title: const Text('Enable Location'),
          content: const Text('Turn on location to detect your current area.'),
          actions: [
            TextButton(
              onPressed: () => Navigator.of(ctx).pop(false),
              child: const Text('Cancel'),
            ),
            TextButton(
              onPressed: () => Navigator.of(ctx).pop(true),
              child: const Text('Enable'),
            ),
          ],
        ),
      );
      if (shouldOpen == true && mounted) {
        await state.openLocationSettings();
      }
      return;
    }

    _showError(
      result.status == LocationFetchStatus.permissionDeniedForever
          ? 'Location permission denied. Please enable it in Settings.'
          : 'Unable to detect current location.',
    );
  }

  Future<void> _onCameraPressed() async {
    if (widget.onPickFromCamera != null &&
        widget.onPickVideoFromCamera == null) {
      await _pickCamera();
      return;
    }
    final choice = await showModalBottomSheet<String>(
      context: context,
      builder: (ctx) => SafeArea(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            ListTile(
              leading: const Icon(
                Icons.photo_camera_outlined,
                color: AppColors.primaryGreen,
              ),
              title: const Text('Take Photo'),
              onTap: () => Navigator.of(ctx).pop('photo'),
            ),
            ListTile(
              leading: const Icon(
                Icons.videocam_outlined,
                color: AppColors.primaryGreen,
              ),
              title: const Text('Record Video (Max 5 min)'),
              onTap: () => Navigator.of(ctx).pop('video'),
            ),
          ],
        ),
      ),
    );
    if (!mounted || choice == null) return;
    if (choice == 'photo') {
      await _pickCamera();
    } else if (choice == 'video') {
      await _pickVideo(ImageSource.camera);
    }
  }

  Future<void> _onGalleryPressed() async {
    if (widget.onPickFromGallery != null &&
        widget.onPickVideoFromGallery == null) {
      await _pickGallery();
      return;
    }
    final choice = await showModalBottomSheet<String>(
      context: context,
      builder: (ctx) => SafeArea(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            ListTile(
              leading: const Icon(
                Icons.photo_library_outlined,
                color: AppColors.primaryGreen,
              ),
              title: const Text(
                'Choose Photos (Up to ${BackendService.maxImagesPerPost})',
              ),
              onTap: () => Navigator.of(ctx).pop('photo'),
            ),
            ListTile(
              leading: const Icon(
                Icons.video_library_outlined,
                color: AppColors.primaryGreen,
              ),
              title: const Text('Choose Video (Max 5 min)'),
              onTap: () => Navigator.of(ctx).pop('video'),
            ),
          ],
        ),
      ),
    );
    if (!mounted || choice == null) return;
    if (choice == 'photo') {
      await _pickGallery();
    } else if (choice == 'video') {
      await _pickVideo(ImageSource.gallery);
    }
  }

  Future<void> _pickVideo(ImageSource source) async {
    final l10n = AppLocalizations.of(context);
    try {
      final path = source == ImageSource.camera
          ? (widget.onPickVideoFromCamera != null
              ? await widget.onPickVideoFromCamera!()
              : (await _picker.pickVideo(
                  source: ImageSource.camera,
                  maxDuration: BackendService.maxVideoDuration,
                ))
                  ?.path)
          : (widget.onPickVideoFromGallery != null
              ? await widget.onPickVideoFromGallery!()
              : (await _picker.pickVideo(
                  source: ImageSource.gallery,
                  maxDuration: BackendService.maxVideoDuration,
                ))
                  ?.path);
      if (!mounted || path == null) return;
      if (!BackendService.isSupportedVideoPath(path)) {
        _showError('Unsupported video format. Please select MP4, MOV, or WebM.');
        return;
      }
      int? durationSec;
      if (!kIsWeb && !path.startsWith('assets/') && File(path).existsSync()) {
        try {
          final ctrl = VideoPlayerController.file(File(path));
          await ctrl.initialize();
          final dur = ctrl.value.duration;
          await ctrl.dispose();
          durationSec = dur.inSeconds;
          if (dur > BackendService.maxVideoDuration) {
            if (!mounted) return;
            _showError('Video duration cannot exceed 5 minutes.');
            return;
          }
        } catch (_) {}
      }
      if (!mounted) return;
      setState(() {
        _videoPath = path;
        _videoDurationSeconds = durationSec;
      });
    } on PlatformException {
      _showError(
        l10n.t(
          source == ImageSource.camera
              ? 'camera_permission_error'
              : 'gallery_permission_error',
        ),
      );
    } catch (_) {
      _showError(
        l10n.t(
          source == ImageSource.camera
              ? 'camera_permission_error'
              : 'gallery_permission_error',
        ),
      );
    }
  }

  Future<void> _pickCamera() async {
    final l10n = AppLocalizations.of(context);
    if (_photos.length >= BackendService.maxImagesPerPost) {
      _showError(l10n.t('max_photos_reached'));
      return;
    }
    try {
      final path = widget.onPickFromCamera != null
          ? await widget.onPickFromCamera!()
          : (await _picker.pickImage(
              source: ImageSource.camera,
              imageQuality: 85,
            ))
              ?.path;
      if (!mounted || path == null) return; // Cancelled: preserve form data
      if (!BackendService.isSupportedImagePath(path)) {
        _showError(l10n.t('invalid_image_format'));
        return;
      }
      setState(() => _photos.add(path));
    } on PlatformException {
      _showError(l10n.t('camera_permission_error'));
    } catch (_) {
      _showError(l10n.t('camera_permission_error'));
    }
  }

  Future<void> _pickGallery() async {
    final l10n = AppLocalizations.of(context);
    if (_photos.length >= BackendService.maxImagesPerPost) {
      _showError(l10n.t('max_photos_reached'));
      return;
    }
    try {
      final remaining = BackendService.maxImagesPerPost - _photos.length;
      final paths = widget.onPickFromGallery != null
          ? await widget.onPickFromGallery!()
          : (await _picker.pickMultiImage(imageQuality: 85, limit: remaining))
              .map((x) => x.path)
              .toList();
      if (!mounted || paths.isEmpty) return; // Cancelled: preserve form data
      final valid =
          paths.where(BackendService.isSupportedImagePath).take(remaining);
      if (valid.length < paths.length) {
        _showError(l10n.t('invalid_image_format'));
      }
      setState(() => _photos.addAll(valid));
    } on PlatformException {
      _showError(l10n.t('gallery_permission_error'));
    } catch (_) {
      _showError(l10n.t('gallery_permission_error'));
    }
  }

  void _movePhoto(int index, int delta) {
    final target = index + delta;
    if (target < 0 || target >= _photos.length) return;
    setState(() {
      final item = _photos.removeAt(index);
      _photos.insert(target, item);
    });
  }

  Future<void> _publishBuySell() async {
    final l10n = AppLocalizations.of(context);
    final isUr = AppScope.of(context).isUrdu;
    final effectiveTitle = _titleController.text.trim();
    final urTitle = isUr ? effectiveTitle : _titleUrController.text.trim();
    if (effectiveTitle.isEmpty) {
      _showError(l10n.t('enter_product_title_error'));
      return;
    }
    final price = int.tryParse(_priceController.text.trim()) ?? 0;
    if (price <= 0) {
      _showError(l10n.t('enter_valid_price_error'));
      return;
    }
    if (_photos.isEmpty && _videoPath == null) {
      _showError('Please add at least 1 photo or a video');
      return;
    }
    final phoneText = _phoneController.text.trim();
    if (phoneText.replaceAll(RegExp(r'[^0-9]'), '').length < 10) {
      _showError('Please enter a valid contact number.');
      return;
    }
    final whatsappText = _whatsappController.text.trim();
    if (!_sameWhatsApp &&
        whatsappText.replaceAll(RegExp(r'[^0-9]'), '').length < 10) {
      _showError('Please enter a valid WhatsApp number.');
      return;
    }

    setState(() {
      _isUploading = true;
      _uploadProgress = 0.35;
    });
    await Future<void>.delayed(const Duration(milliseconds: 120));
    if (!mounted) return;
    setState(() => _uploadProgress = 0.85);

    final areaText = _areaController.text.trim().isEmpty
        ? 'Lakki City'
        : _areaController.text.trim();
    final descText = _descriptionController.text.trim();
    final urDesc = isUr
        ? descText
        : _descriptionUrController.text.trim();
    final effectiveDesc = descText.isNotEmpty
        ? descText
        : 'Clean condition, ready for inspection.';

    final result = _isEditing
        ? AppScope.of(context).updatePost(
            id: widget.editingListing!.id,
            title: effectiveTitle,
            pricePkr: price,
            description: effectiveDesc,
            province: _province,
            district: _district,
            area: areaText,
            phone: phoneText,
            whatsappPhone: _sameWhatsApp ? phoneText : whatsappText,
            sameAsContactWhatsapp: _sameWhatsApp,
            latitude: _latitude,
            longitude: _longitude,
            listingLanguage: isUr ? 'ur' : 'en',
            titleUr: urTitle.isNotEmpty ? urTitle : null,
            descriptionUr: urDesc.isNotEmpty ? urDesc : null,
            isNegotiable: _negotiable,
            images: List<String>.from(_photos),
            videoUrl: _videoPath,
            videoDurationSeconds: _videoDurationSeconds,
            clearVideo: _videoPath == null,
          )
        : AppScope.of(context).createPost(
            title: effectiveTitle,
            pricePkr: price,
            category: _category,
            subcategory: _subcategory,
            province: _province,
            district: _district,
            area: areaText,
            description: effectiveDesc,
            phone: phoneText,
            whatsappPhone: _sameWhatsApp ? phoneText : whatsappText,
            sameAsContactWhatsapp: _sameWhatsApp,
            latitude: _latitude,
            longitude: _longitude,
            listingLanguage: isUr ? 'ur' : 'en',
            titleUr: urTitle.isNotEmpty ? urTitle : null,
            descriptionUr: urDesc.isNotEmpty ? urDesc : null,
            isNegotiable: _negotiable,
            images: List<String>.from(_photos),
            videoUrl: _videoPath,
            videoDurationSeconds: _videoDurationSeconds,
          );

    if (!mounted) return;
    setState(() {
      _isUploading = false;
      _uploadProgress = 0;
    });
    if (!result.success) {
      _showError(l10n.t(result.errorKey ?? 'invalid_post_fields'));
      return;
    }
    if (_isEditing) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(
            BackendConfig.isApiEnabled
                ? 'Post updated!'
                : 'Post updated locally on this device.',
          ),
          backgroundColor: AppColors.primaryGreen,
        ),
      );
      Navigator.of(context).pop();
      return;
    }
    _titleController.clear();
    _titleUrController.clear();
    _descriptionController.clear();
    _descriptionUrController.clear();
    _whatsappController.clear();
    _photos.clear();
    _videoPath = null;
    _videoDurationSeconds = null;
    if (!BackendConfig.isApiEnabled) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text(
            'Saved locally on this device only (cloud sync disabled).',
          ),
          backgroundColor: AppColors.primaryGreen,
        ),
      );
    }
    Navigator.of(context).push(
      MaterialPageRoute<void>(builder: (_) => const MyPostsScreen()),
    );
  }

  Future<void> _openAreaPickerSheet(List<String> areas) async {
    var query = '';
    final selected = await showModalBottomSheet<String>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Theme.of(context).cardColor,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(18)),
      ),
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setModalState) {
          final filtered = areas
              .where(
                (a) =>
                    query.trim().isEmpty ||
                    a.toLowerCase().contains(query.trim().toLowerCase()),
              )
              .toList();
          return SafeArea(
            child: Padding(
              padding: EdgeInsets.fromLTRB(
                16,
                14,
                16,
                16 + MediaQuery.of(ctx).viewInsets.bottom,
              ),
              child: SizedBox(
                height: 420,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'Select Area in $_district',
                      style: TextStyle(
                        fontSize: 16,
                        fontWeight: FontWeight.w700,
                        color: Theme.of(ctx).colorScheme.onSurface,
                      ),
                    ),
                    const SizedBox(height: 10),
                    TextField(
                      onChanged: (v) => setModalState(() => query = v),
                      decoration: const InputDecoration(
                        hintText: 'Search area...',
                        prefixIcon: Icon(
                          Icons.search,
                          color: AppColors.primaryGreen,
                        ),
                        isDense: true,
                      ),
                    ),
                    const SizedBox(height: 8),
                    Expanded(
                      child: filtered.isEmpty
                          ? const Center(
                              child: Text('No matching area found.'),
                            )
                          : ListView.separated(
                              itemCount: filtered.length,
                              separatorBuilder: (_, _) => Divider(
                                height: 1,
                                color: Theme.of(ctx)
                                    .dividerColor
                                    .withValues(alpha: 0.45),
                              ),
                              itemBuilder: (ctx, i) {
                                final area = filtered[i];
                                final isCurrent =
                                    _areaController.text.trim() == area;
                                return ListTile(
                                  dense: true,
                                  title: Text(
                                    area,
                                    style: TextStyle(
                                      fontWeight: isCurrent
                                          ? FontWeight.w700
                                          : FontWeight.w500,
                                      color: isCurrent
                                          ? AppColors.primaryGreen
                                          : Theme.of(ctx)
                                              .colorScheme
                                              .onSurface,
                                    ),
                                  ),
                                  trailing: isCurrent
                                      ? const Icon(
                                          Icons.check,
                                          color: AppColors.primaryGreen,
                                          size: 18,
                                        )
                                      : null,
                                  onTap: () => Navigator.of(ctx).pop(area),
                                );
                              },
                            ),
                    ),
                  ],
                ),
              ),
            ),
          );
        },
      ),
    );
    if (!mounted || selected == null) return;
    setState(() => _areaController.text = selected);
  }

  @override
  Widget build(BuildContext context) {
    final catMeta = MarketplaceCategories.metaFor(_category);
    final isUr = AppScope.of(context).isUrdu;
    final onSurface = Theme.of(context).colorScheme.onSurface;
    final onSurfaceVariant = Theme.of(context).colorScheme.onSurfaceVariant;
    final areaSuggestions = PakistanLocations.areasFor(_province, _district)
        .where((a) => a != 'All Areas')
        .toList();

    final content = SafeArea(
      child: Column(
        children: [
          if (!_isEditing) const LakkiTabHeader(title: 'Create Post'),
          Expanded(
            child: SingleChildScrollView(
              physics: const ClampingScrollPhysics(),
              padding: const EdgeInsets.fromLTRB(14, 8, 14, 10),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Container(
                    padding: const EdgeInsets.fromLTRB(10, 8, 10, 8),
                    decoration: BoxDecoration(
                      color: Theme.of(context).cardColor,
                      borderRadius: BorderRadius.circular(12),
                      border:
                          Border.all(color: Theme.of(context).dividerColor),
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            Text(
                              'Product Photos',
                              style: TextStyle(
                                fontSize: 13,
                                fontWeight: FontWeight.w700,
                                color: onSurface,
                              ),
                            ),
                            Text(
                              '${_photos.length} / ${BackendService.maxImagesPerPost} added',
                              style: TextStyle(
                                fontSize: 11.5,
                                color: onSurfaceVariant,
                              ),
                            ),
                          ],
                        ),
                        const SizedBox(height: 6),
                        Row(
                          children: [
                            Expanded(
                              child: OutlinedButton.icon(
                                onPressed:
                                    _isUploading ? null : _onCameraPressed,
                                icon: const Icon(
                                  Icons.photo_camera_outlined,
                                  size: 17,
                                  color: AppColors.primaryGreen,
                                ),
                                label: Text(
                                  AppLocalizations.of(context).t('camera'),
                                  style: const TextStyle(fontSize: 12.5),
                                ),
                                style: OutlinedButton.styleFrom(
                                  minimumSize: const Size.fromHeight(36),
                                  padding: const EdgeInsets.symmetric(
                                    horizontal: 8,
                                  ),
                                ),
                              ),
                            ),
                            const SizedBox(width: 8),
                            Expanded(
                              child: OutlinedButton.icon(
                                onPressed:
                                    _isUploading ? null : _onGalleryPressed,
                                icon: const Icon(
                                  Icons.photo_library_outlined,
                                  size: 17,
                                  color: AppColors.primaryGreen,
                                ),
                                label: Text(
                                  AppLocalizations.of(context).t('gallery'),
                                  style: const TextStyle(fontSize: 12.5),
                                ),
                                style: OutlinedButton.styleFrom(
                                  minimumSize: const Size.fromHeight(36),
                                  padding: const EdgeInsets.symmetric(
                                    horizontal: 8,
                                  ),
                                ),
                              ),
                            ),
                          ],
                        ),
                        if (_isUploading) ...[
                          const SizedBox(height: 6),
                          LinearProgressIndicator(
                            value: _uploadProgress,
                            color: AppColors.primaryGreen,
                            backgroundColor:
                                AppColors.charcoal.withValues(alpha: 0.12),
                          ),
                        ],
                        if (_photos.isNotEmpty) ...[
                          const SizedBox(height: 8),
                          Wrap(
                            spacing: 8,
                            runSpacing: 6,
                            children: List.generate(_photos.length, (i) {
                              return Column(
                                mainAxisSize: MainAxisSize.min,
                                children: [
                                  Stack(
                                    clipBehavior: Clip.none,
                                    children: [
                                      ClipRRect(
                                        borderRadius: BorderRadius.circular(8),
                                        child: LakkiListingImage(
                                          path: _photos[i],
                                          width: 60,
                                          height: 52,
                                          fit: BoxFit.cover,
                                        ),
                                      ),
                                      Positioned(
                                        top: -5,
                                        right: -5,
                                        child: GestureDetector(
                                          onTap: () => setState(
                                            () => _photos.removeAt(i),
                                          ),
                                          child: Container(
                                            width: 18,
                                            height: 18,
                                            decoration: const BoxDecoration(
                                              color: AppColors.accentRed,
                                              shape: BoxShape.circle,
                                            ),
                                            child: const Icon(
                                              Icons.close,
                                              size: 12,
                                              color: AppColors.white,
                                            ),
                                          ),
                                        ),
                                      ),
                                    ],
                                  ),
                                  Row(
                                    mainAxisSize: MainAxisSize.min,
                                    children: [
                                      InkWell(
                                        onTap: i > 0
                                            ? () => _movePhoto(i, -1)
                                            : null,
                                        child: Icon(
                                          Icons.chevron_left,
                                          size: 16,
                                          color: i > 0
                                              ? AppColors.primaryGreen
                                              : AppColors.charcoal
                                                  .withValues(alpha: 0.25),
                                        ),
                                      ),
                                      const SizedBox(width: 6),
                                      InkWell(
                                        onTap: i < _photos.length - 1
                                            ? () => _movePhoto(i, 1)
                                            : null,
                                        child: Icon(
                                          Icons.chevron_right,
                                          size: 16,
                                          color: i < _photos.length - 1
                                              ? AppColors.primaryGreen
                                              : AppColors.charcoal
                                                  .withValues(alpha: 0.25),
                                        ),
                                      ),
                                    ],
                                  ),
                                ],
                              );
                            }),
                          ),
                        ],
                        if (_videoPath != null) ...[
                          const SizedBox(height: 8),
                          Stack(
                            children: [
                              LakkiVideoPlayerBox(
                                path: _videoPath!,
                                aspectRatio: 16 / 9,
                              ),
                              Positioned(
                                top: 6,
                                right: 6,
                                child: GestureDetector(
                                  onTap: () =>
                                      setState(() => _videoPath = null),
                                  child: Container(
                                    padding: const EdgeInsets.all(5),
                                    decoration: const BoxDecoration(
                                      color: AppColors.accentRed,
                                      shape: BoxShape.circle,
                                    ),
                                    child: const Icon(
                                      Icons.close,
                                      size: 14,
                                      color: AppColors.white,
                                    ),
                                  ),
                                ),
                              ),
                            ],
                          ),
                        ],
                      ],
                    ),
                  ),
                  const SizedBox(height: 8),
                  Text(
                    'Product title / پروڈکٹ کا نام',
                    style: TextStyle(
                      fontSize: 12,
                      fontWeight: FontWeight.w600,
                      color: onSurface,
                    ),
                  ),
                  const SizedBox(height: 4),
                  Directionality(
                    textDirection:
                        isUr ? TextDirection.rtl : TextDirection.ltr,
                    child: TextField(
                      controller: _titleController,
                      textAlign: isUr ? TextAlign.right : TextAlign.left,
                      style: const TextStyle(fontSize: 13.5),
                      decoration: InputDecoration(
                        isDense: true,
                        contentPadding: const EdgeInsets.symmetric(
                          horizontal: 12,
                          vertical: 10,
                        ),
                        hintText:
                            'e.g., Honda CG 125 2023 / مثال: ہونڈا سی جی 125',
                        hintStyle: TextStyle(
                          fontSize: 12.5,
                          color: onSurfaceVariant.withValues(alpha: 0.72),
                        ),
                      ),
                    ),
                  ),
                  const SizedBox(height: 8),
                  Text(
                    'Category & Subcategory / کیٹیگری اور ذیلی کیٹیگری',
                    style: TextStyle(
                      fontSize: 12,
                      fontWeight: FontWeight.w600,
                      color: onSurface,
                    ),
                  ),
                  const SizedBox(height: 4),
                  InkWell(
                    onTap: _isEditing
                        ? null
                        : () async {
                            final picked =
                                await CategorySelectionScreen.show(
                              context,
                              initialSubcategory: _subcategory,
                            );
                            if (!mounted || picked == null) return;
                            setState(() {
                              _category = picked.category;
                              _subcategory = picked.subcategory;
                            });
                          },
                    borderRadius: BorderRadius.circular(10),
                    child: Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 10,
                        vertical: 7,
                      ),
                      decoration: BoxDecoration(
                        color: Theme.of(context).cardColor,
                        borderRadius: BorderRadius.circular(10),
                        border:
                            Border.all(color: Theme.of(context).dividerColor),
                      ),
                      child: Row(
                        children: [
                          Container(
                            width: 34,
                            height: 34,
                            padding: const EdgeInsets.all(3),
                            decoration: BoxDecoration(
                              color: Colors.white,
                              borderRadius: BorderRadius.circular(7),
                              border: Border.all(
                                color: Theme.of(context)
                                    .dividerColor
                                    .withValues(alpha: 0.6),
                              ),
                            ),
                            child: LakkiListingImage(
                              path: catMeta.imagePath,
                              fit: BoxFit.contain,
                            ),
                          ),
                          const SizedBox(width: 10),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  _category,
                                  style: TextStyle(
                                    fontSize: 13,
                                    fontWeight: FontWeight.w700,
                                    color: onSurface,
                                  ),
                                ),
                                Text(
                                  _subcategory,
                                  style: TextStyle(
                                    fontSize: 11.5,
                                    color: onSurfaceVariant,
                                  ),
                                ),
                              ],
                            ),
                          ),
                          if (!_isEditing)
                            const Icon(
                              Icons.chevron_right,
                              size: 20,
                              color: AppColors.primaryGreen,
                            ),
                        ],
                      ),
                    ),
                  ),
                  const SizedBox(height: 8),
                  Row(
                    children: [
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              'Price (PKR) / قیمت',
                              style: TextStyle(
                                fontSize: 12,
                                fontWeight: FontWeight.w600,
                                color: onSurface,
                              ),
                            ),
                            const SizedBox(height: 4),
                            TextField(
                              controller: _priceController,
                              keyboardType: TextInputType.number,
                              style: const TextStyle(fontSize: 13.5),
                              decoration: const InputDecoration(
                                isDense: true,
                                contentPadding: EdgeInsets.symmetric(
                                  horizontal: 10,
                                  vertical: 10,
                                ),
                                hintText: '285000',
                              ),
                            ),
                          ],
                        ),
                      ),
                      const SizedBox(width: 8),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              'Contact number',
                              style: TextStyle(
                                fontSize: 12,
                                fontWeight: FontWeight.w600,
                                color: onSurface,
                              ),
                            ),
                            const SizedBox(height: 4),
                            TextField(
                              controller: _phoneController,
                              keyboardType: TextInputType.phone,
                              style: const TextStyle(fontSize: 13.5),
                              decoration: const InputDecoration(
                                isDense: true,
                                contentPadding: EdgeInsets.symmetric(
                                  horizontal: 10,
                                  vertical: 10,
                                ),
                                hintText: '0300-5551234',
                              ),
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 4),
                  InkWell(
                    onTap: () =>
                        setState(() => _sameWhatsApp = !_sameWhatsApp),
                    child: Padding(
                      padding: const EdgeInsets.symmetric(vertical: 2),
                      child: Row(
                        children: [
                          SizedBox(
                            width: 22,
                            height: 22,
                            child: Checkbox(
                              value: _sameWhatsApp,
                              visualDensity: VisualDensity.compact,
                              activeColor: AppColors.primaryGreen,
                              onChanged: (v) =>
                                  setState(() => _sameWhatsApp = v ?? true),
                            ),
                          ),
                          const SizedBox(width: 8),
                          Expanded(
                            child: Text(
                              'WhatsApp number is the same as contact number',
                              style: TextStyle(
                                fontSize: 12,
                                color: onSurface,
                              ),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                  if (!_sameWhatsApp) ...[
                    const SizedBox(height: 4),
                    TextField(
                      controller: _whatsappController,
                      keyboardType: TextInputType.phone,
                      style: const TextStyle(fontSize: 13),
                      decoration: const InputDecoration(
                        isDense: true,
                        contentPadding: EdgeInsets.symmetric(
                          horizontal: 10,
                          vertical: 9,
                        ),
                        labelText: 'WhatsApp number',
                        hintText: '03XX-XXXXXXX',
                      ),
                    ),
                  ],
                  const SizedBox(height: 6),
                  Text(
                    'Description / تفصیل',
                    style: TextStyle(
                      fontSize: 12,
                      fontWeight: FontWeight.w600,
                      color: onSurface,
                    ),
                  ),
                  const SizedBox(height: 4),
                  Directionality(
                    textDirection:
                        isUr ? TextDirection.rtl : TextDirection.ltr,
                    child: TextField(
                      controller: _descriptionController,
                      textAlign: isUr ? TextAlign.right : TextAlign.left,
                      minLines: 2,
                      maxLines: 3,
                      style: const TextStyle(fontSize: 13),
                      decoration: InputDecoration(
                        isDense: true,
                        contentPadding: const EdgeInsets.symmetric(
                          horizontal: 10,
                          vertical: 8,
                        ),
                        hintText: isUr
                            ? '${catMeta.urHint}\n${catMeta.enHint}'
                            : '${catMeta.enHint}\n${catMeta.urHint}',
                        hintMaxLines: 4,
                        hintStyle: TextStyle(
                          fontSize: 11.5,
                          color: onSurfaceVariant.withValues(alpha: 0.72),
                        ),
                      ),
                    ),
                  ),
                  const SizedBox(height: 8),
                  Row(
                    children: [
                      Expanded(
                        child: _CompactDropdown(
                          label: 'Province',
                          value: _province,
                          items: PakistanLocations.selectableProvinces,
                          onChanged: (v) {
                            final nextDistricts =
                                PakistanLocations.districtsFor(v);
                            final nextDistrict = nextDistricts.isNotEmpty
                                ? nextDistricts.first
                                : _district;
                            final nextAreas = PakistanLocations.areasFor(
                              v,
                              nextDistrict,
                            ).where((a) => a != 'All Areas').toList();
                            setState(() {
                              _province = v;
                              _district = nextDistrict;
                              _areaController.text =
                                  nextAreas.isNotEmpty ? nextAreas.first : '';
                            });
                          },
                        ),
                      ),
                      const SizedBox(width: 8),
                      Expanded(
                        child: _CompactDropdown(
                          label: 'District',
                          value: PakistanLocations.districtsFor(_province)
                                  .contains(_district)
                              ? _district
                              : PakistanLocations.districtsFor(_province).first,
                          items: PakistanLocations.districtsFor(_province),
                          onChanged: (v) {
                            final nextAreas = PakistanLocations.areasFor(
                              _province,
                              v,
                            ).where((a) => a != 'All Areas').toList();
                            setState(() {
                              _district = v;
                              _areaController.text =
                                  nextAreas.isNotEmpty ? nextAreas.first : '';
                            });
                          },
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 6),
                  TextField(
                    controller: _areaController,
                    style: const TextStyle(fontSize: 13),
                    decoration: InputDecoration(
                      isDense: true,
                      contentPadding: const EdgeInsets.symmetric(
                        horizontal: 10,
                        vertical: 9,
                      ),
                      labelText: 'Area / Location',
                      hintText: 'Type or choose area in $_district...',
                      suffixIcon: IconButton(
                        tooltip: 'Choose area in $_district',
                        icon: const Icon(
                          Icons.arrow_drop_down_circle_outlined,
                          color: AppColors.primaryGreen,
                          size: 20,
                        ),
                        onPressed: () =>
                            _openAreaPickerSheet(areaSuggestions),
                      ),
                    ),
                  ),
                  const SizedBox(height: 4),
                  InkWell(
                    onTap: _detectingLocation
                        ? null
                        : () => _toggleUseCurrentLocation(!_useCurrentLocation),
                    child: Padding(
                      padding: const EdgeInsets.symmetric(vertical: 2),
                      child: Row(
                        children: [
                          SizedBox(
                            width: 22,
                            height: 22,
                            child: Checkbox(
                              value: _useCurrentLocation,
                              visualDensity: VisualDensity.compact,
                              activeColor: AppColors.primaryGreen,
                              onChanged: _detectingLocation
                                  ? null
                                  : _toggleUseCurrentLocation,
                            ),
                          ),
                          const SizedBox(width: 8),
                          Text(
                            'Use my current location',
                            style: TextStyle(fontSize: 12, color: onSurface),
                          ),
                          if (_detectingLocation) ...[
                            const SizedBox(width: 8),
                            const SizedBox(
                              width: 12,
                              height: 12,
                              child: CircularProgressIndicator(strokeWidth: 2),
                            ),
                          ],
                          if (_useCurrentLocation && !_detectingLocation) ...[
                            const SizedBox(width: 8),
                            Expanded(
                              child: Text(
                                '(${_areaController.text}, $_district)',
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                                style: const TextStyle(
                                  fontSize: 11.5,
                                  fontWeight: FontWeight.w600,
                                  color: AppColors.primaryGreen,
                                ),
                              ),
                            ),
                          ],
                        ],
                      ),
                    ),
                  ),
                  const SizedBox(height: 8),
                  ElevatedButton(
                    onPressed: _publishBuySell,
                    style: ElevatedButton.styleFrom(
                      minimumSize: const Size.fromHeight(44),
                    ),
                    child: Text(_isEditing ? 'Save Changes' : 'Publish Post'),
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
    if (!_isEditing) return content;
    return Scaffold(
      appBar: AppBar(title: const Text('Edit Post')),
      body: content,
    );
  }
}

class _CompactDropdown extends StatelessWidget {
  const _CompactDropdown({
    required this.label,
    required this.value,
    required this.items,
    required this.onChanged,
  });

  final String label;
  final String value;
  final List<String> items;
  final ValueChanged<String> onChanged;

  @override
  Widget build(BuildContext context) {
    final onSurface = Theme.of(context).colorScheme.onSurface;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          label,
          style: TextStyle(
            fontSize: 13,
            fontWeight: FontWeight.w600,
            color: onSurface,
          ),
        ),
        const SizedBox(height: 6),
        DropdownButtonFormField<String>(
          key: ValueKey<String>('${label}_$value'),
          initialValue: items.contains(value) ? value : items.first,
          isExpanded: true,
          dropdownColor: Theme.of(context).cardColor,
          style: TextStyle(fontSize: 12.5, color: onSurface),
          items: items
              .map(
                (e) => DropdownMenuItem<String>(
                  value: e,
                  child: Text(e, overflow: TextOverflow.ellipsis),
                ),
              )
              .toList(),
          onChanged: (v) {
            if (v != null) onChanged(v);
          },
        ),
      ],
    );
  }
}
