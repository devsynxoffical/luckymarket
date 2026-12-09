import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:image_picker/image_picker.dart';

import '../config/backend_config.dart';
import '../data/marketplace_categories.dart';
import '../data/pakistan_locations.dart';
import '../l10n/app_localizations.dart';
import '../models/marketplace_models.dart';
import '../services/backend_service.dart';
import '../services/location_service.dart';
import '../state/app_state.dart';
import '../theme/app_colors.dart';
import '../widgets/auth_widgets.dart';
import '../widgets/main_widgets.dart';
import '../widgets/video_player_box.dart';
import 'profile_sub_screens.dart';

/// Create Post screen supporting both Buy & Sell and Announcement modes.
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
  bool _isAnnouncement = false;
  bool _isUploading = false;
  double _uploadProgress = 0;

  // Buy & Sell controllers
  final _titleController = TextEditingController();
  final _priceController = TextEditingController(text: '285000');
  final _descriptionController = TextEditingController();
  final _areaController = TextEditingController(text: 'Lakki City');
  final _phoneController = TextEditingController(text: '0300-5551234');
  String _category = 'Motorcycles';
  String _subcategory =
      MarketplaceCategories.subcategoriesFor('Motorcycles').first;
  String _province = 'KPK';
  String _district = 'Lakki Marwat';
  bool _negotiable = true;
  bool _sameWhatsApp = true;
  bool _useCurrentLocation = false;
  bool _detectingLocation = false;
  final List<String> _photos = [];
  String? _videoPath;

  // Announcement state
  final _announcementController = TextEditingController(
    text:
        'Looking for a 2-bedroom house for rent near Main Bazar, Lakki Marwat. '
        'Family of 4. Please call or WhatsApp.',
  );
  int _selectedSwatchIndex = 0;

  bool get _isEditing => widget.editingListing != null;

  @override
  void initState() {
    super.initState();
    final item = widget.editingListing;
    if (item != null) {
      _isAnnouncement = item.category == 'Announcement';
      _titleController.text = item.title;
      _priceController.text = item.pricePkr.toString();
      _descriptionController.text = item.description;
      _areaController.text = item.area;
      _phoneController.text = item.sellerPhone;
      _category = item.category;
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
      if (_isAnnouncement) {
        _announcementController.text = item.description;
        if (item.announcementColor != null) {
          final idx = AppColors.announcementPalette.indexWhere(
            (c) => c.toARGB32() == item.announcementColor,
          );
          if (idx >= 0) _selectedSwatchIndex = idx;
        }
      }
    }
  }

  @override
  void dispose() {
    _titleController.dispose();
    _priceController.dispose();
    _descriptionController.dispose();
    _areaController.dispose();
    _phoneController.dispose();
    _announcementController.dispose();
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
              title: const Text('Record Video (Max 2 min)'),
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
              title: const Text('Choose Video (Max 2 min)'),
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
      setState(() => _videoPath = path);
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
    final title = _titleController.text.trim();
    if (title.isEmpty) {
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
    final descText = _descriptionController.text.trim().isEmpty
        ? 'Clean condition, ready for inspection.'
        : _descriptionController.text.trim();
    final phoneText = _phoneController.text.trim();

    final result = _isEditing
        ? AppScope.of(context).updatePost(
            id: widget.editingListing!.id,
            title: title,
            pricePkr: price,
            description: descText,
            province: _province,
            district: _district,
            area: areaText,
            phone: phoneText,
            isNegotiable: _negotiable,
            images: List<String>.from(_photos),
            videoUrl: _videoPath,
            clearVideo: _videoPath == null,
          )
        : AppScope.of(context).createPost(
            title: title,
            pricePkr: price,
            category: _category,
            subcategory: _subcategory,
            province: _province,
            district: _district,
            area: areaText,
            description: descText,
            phone: phoneText,
            isNegotiable: _negotiable,
            images: List<String>.from(_photos),
            videoUrl: _videoPath,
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
    _descriptionController.clear();
    _photos.clear();
    _videoPath = null;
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

  void _publishAnnouncement() {
    final l10n = AppLocalizations.of(context);
    final text = _announcementController.text.trim();
    if (text.isEmpty) {
      _showError('Please enter announcement details');
      return;
    }
    final phone = _phoneController.text.trim().isEmpty
        ? AppScope.of(context).userPhone
        : _phoneController.text.trim();
    final title = text.length > 42 ? '${text.substring(0, 42)}...' : text;
    final areaText = _areaController.text.trim().isEmpty
        ? 'Main Bazar'
        : _areaController.text.trim();
    final selectedColor =
        AppColors.announcementPalette[_selectedSwatchIndex].toARGB32();
    final res = _isEditing
        ? AppScope.of(context).updatePost(
            id: widget.editingListing!.id,
            title: title,
            pricePkr: 0,
            description: text,
            province: _province,
            district: _district,
            area: areaText,
            phone: phone,
            isNegotiable: false,
            images: const [],
            clearVideo: true,
            announcementColor: selectedColor,
          )
        : AppScope.of(context).createPost(
            title: title,
            pricePkr: 0,
            category: 'Announcement',
            province: _province,
            district: _district,
            area: areaText,
            description: text,
            phone: phone,
            isNegotiable: false,
            images: const [],
            announcementColor: selectedColor,
          );
    if (!res.success) {
      _showError(l10n.t(res.errorKey ?? 'invalid_post_fields'));
      return;
    }
    if (_isEditing) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(
            BackendConfig.isApiEnabled
                ? 'Announcement updated!'
                : 'Announcement updated locally on this device.',
          ),
          backgroundColor: AppColors.primaryGreen,
        ),
      );
      Navigator.of(context).pop();
      return;
    }
    _announcementController.clear();
    _photos.clear();
    _videoPath = null;
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text(
          BackendConfig.isApiEnabled
              ? 'Announcement published!'
              : 'Saved locally on this device only (cloud sync disabled).',
        ),
        backgroundColor: AppColors.primaryGreen,
      ),
    );
    Navigator.of(context).push(
      MaterialPageRoute<void>(builder: (_) => const MyPostsScreen()),
    );
  }

  @override
  Widget build(BuildContext context) {
    final content = SafeArea(
      child: Column(
        children: [
          if (!_isEditing) const LakkiTabHeader(title: 'Create Post'),
          Expanded(
            child: ListView(
              padding: const EdgeInsets.fromLTRB(16, 14, 16, 28),
              children: [
                if (!_isEditing) ...[
                  Row(
                    children: [
                      Expanded(
                        child: _ModeCard(
                          icon: Icons.sell_outlined,
                          title: 'Buy & Sell',
                          subtitle: 'Sell an item',
                          selected: !_isAnnouncement,
                          onTap: () => setState(() => _isAnnouncement = false),
                        ),
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: _ModeCard(
                          icon: Icons.campaign_outlined,
                          title: 'Announcement',
                          subtitle: 'Wanted or notice',
                          selected: _isAnnouncement,
                          onTap: () => setState(() => _isAnnouncement = true),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 12),
                ],
                if (!_isAnnouncement) ...[
                  LakkiFormCard(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            Text(
                              'Product Photos',
                              style: TextStyle(
                                fontSize: 14,
                                fontWeight: FontWeight.w700,
                                color: Theme.of(context).colorScheme.onSurface,
                              ),
                            ),
                            Text(
                              '${_photos.length} / ${BackendService.maxImagesPerPost} added',
                              style: TextStyle(
                                fontSize: 12,
                                color: Theme.of(context)
                                    .colorScheme
                                    .onSurfaceVariant,
                              ),
                            ),
                          ],
                        ),
                        const SizedBox(height: 10),
                        Row(
                          children: [
                            Expanded(
                              child: OutlinedButton.icon(
                                onPressed:
                                    _isUploading ? null : _onCameraPressed,
                                icon: const Icon(
                                  Icons.photo_camera_outlined,
                                  size: 18,
                                  color: AppColors.primaryGreen,
                                ),
                                label: Text(AppLocalizations.of(context).t('camera')),
                                style: OutlinedButton.styleFrom(
                                  minimumSize: const Size.fromHeight(42),
                                ),
                              ),
                            ),
                            const SizedBox(width: 10),
                            Expanded(
                              child: OutlinedButton.icon(
                                onPressed:
                                    _isUploading ? null : _onGalleryPressed,
                                icon: const Icon(
                                  Icons.photo_library_outlined,
                                  size: 18,
                                  color: AppColors.primaryGreen,
                                ),
                                label: Text(AppLocalizations.of(context).t('gallery')),
                                style: OutlinedButton.styleFrom(
                                  minimumSize: const Size.fromHeight(42),
                                ),
                              ),
                            ),
                          ],
                        ),
                        if (_isUploading) ...[
                          const SizedBox(height: 10),
                          LinearProgressIndicator(
                            value: _uploadProgress,
                            color: AppColors.primaryGreen,
                            backgroundColor:
                                AppColors.charcoal.withValues(alpha: 0.12),
                          ),
                        ],
                        const SizedBox(height: 12),
                        Wrap(
                          spacing: 10,
                          runSpacing: 10,
                          children: List.generate(_photos.length, (i) {
                            return Column(
                              mainAxisSize: MainAxisSize.min,
                              children: [
                                Stack(
                                  clipBehavior: Clip.none,
                                  children: [
                                    ClipRRect(
                                      borderRadius: BorderRadius.circular(10),
                                      child: LakkiListingImage(
                                        path: _photos[i],
                                        width: 78,
                                        height: 68,
                                        fit: BoxFit.cover,
                                      ),
                                    ),
                                    Positioned(
                                      top: -6,
                                      right: -6,
                                      child: GestureDetector(
                                        onTap: () =>
                                            setState(() => _photos.removeAt(i)),
                                        child: Container(
                                          width: 22,
                                          height: 22,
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
                                const SizedBox(height: 4),
                                Row(
                                  mainAxisSize: MainAxisSize.min,
                                  children: [
                                    InkWell(
                                      onTap: i > 0 ? () => _movePhoto(i, -1) : null,
                                      child: Icon(
                                        Icons.chevron_left,
                                        size: 18,
                                        color: i > 0
                                            ? AppColors.primaryGreen
                                            : AppColors.charcoal
                                                .withValues(alpha: 0.25),
                                      ),
                                    ),
                                    const SizedBox(width: 8),
                                    InkWell(
                                      onTap: i < _photos.length - 1
                                          ? () => _movePhoto(i, 1)
                                          : null,
                                      child: Icon(
                                        Icons.chevron_right,
                                        size: 18,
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
                        if (_videoPath != null) ...[
                          const SizedBox(height: 12),
                          Stack(
                            children: [
                              LakkiVideoPlayerBox(
                                path: _videoPath!,
                                aspectRatio: 16 / 9,
                              ),
                              Positioned(
                                top: 8,
                                right: 8,
                                child: GestureDetector(
                                  onTap: () =>
                                      setState(() => _videoPath = null),
                                  child: Container(
                                    padding: const EdgeInsets.all(6),
                                    decoration: const BoxDecoration(
                                      color: AppColors.accentRed,
                                      shape: BoxShape.circle,
                                    ),
                                    child: const Icon(
                                      Icons.close,
                                      size: 16,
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
                  const SizedBox(height: 14),
                  LakkiLabeledField(
                    label: 'Product title',
                    hintText: 'e.g., Honda CG 125 2023',
                    controller: _titleController,
                  ),
                  const SizedBox(height: 12),
                  Row(
                    children: [
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              'Category',
                              style: TextStyle(
                                fontSize: 13,
                                fontWeight: FontWeight.w600,
                                color: Theme.of(context).colorScheme.onSurface,
                              ),
                            ),
                            const SizedBox(height: 6),
                            DropdownButtonFormField<String>(
                              initialValue: _category,
                              isExpanded: true,
                              dropdownColor: Theme.of(context).cardColor,
                              items: MarketplaceCategories.categories
                                  .map(
                                    (e) => DropdownMenuItem<String>(
                                      value: e,
                                      child: Text(
                                        e,
                                        overflow: TextOverflow.ellipsis,
                                      ),
                                    ),
                                  )
                                  .toList(),
                              onChanged: _isEditing
                                  ? null
                                  : (v) {
                                      if (v != null) {
                                        final nextSubs = MarketplaceCategories
                                            .subcategoriesFor(v);
                                        setState(() {
                                          _category = v;
                                          _subcategory = nextSubs.first;
                                        });
                                      }
                                    },
                            ),
                            if (_isEditing)
                              Padding(
                                padding: const EdgeInsets.only(top: 4),
                                child: Text(
                                  'Category locked while editing',
                                  style: TextStyle(
                                    fontSize: 11,
                                    color: Theme.of(context)
                                        .colorScheme
                                        .onSurfaceVariant,
                                  ),
                                ),
                              ),
                          ],
                        ),
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              'Subcategory',
                              style: TextStyle(
                                fontSize: 13,
                                fontWeight: FontWeight.w600,
                                color: Theme.of(context).colorScheme.onSurface,
                              ),
                            ),
                            const SizedBox(height: 6),
                            DropdownButtonFormField<String>(
                              key: ValueKey('sub_${_category}_$_subcategory'),
                              initialValue: MarketplaceCategories
                                      .subcategoriesFor(_category)
                                      .contains(_subcategory)
                                  ? _subcategory
                                  : MarketplaceCategories.subcategoriesFor(
                                      _category,
                                    ).first,
                              isExpanded: true,
                              dropdownColor: Theme.of(context).cardColor,
                              items: MarketplaceCategories.subcategoriesFor(
                                _category,
                              )
                                  .map(
                                    (e) => DropdownMenuItem<String>(
                                      value: e,
                                      child: Text(
                                        e,
                                        overflow: TextOverflow.ellipsis,
                                      ),
                                    ),
                                  )
                                  .toList(),
                              onChanged: _isEditing
                                  ? null
                                  : (v) {
                                      if (v != null) {
                                        setState(() => _subcategory = v);
                                      }
                                    },
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 12),
                  Row(
                    children: [
                      Expanded(
                        child: LakkiLabeledField(
                          label: 'Price (PKR)',
                          hintText: '285000',
                          controller: _priceController,
                          keyboardType: TextInputType.number,
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 6),
                  CheckboxListTile(
                    value: _negotiable,
                    onChanged: (v) => setState(() => _negotiable = v ?? true),
                    contentPadding: EdgeInsets.zero,
                    controlAffinity: ListTileControlAffinity.leading,
                    activeColor: AppColors.primaryGreen,
                    title: const Text(
                      'Price is negotiable',
                      style: TextStyle(fontSize: 13.5, color: AppColors.black),
                    ),
                  ),
                  const Text(
                    'Description',
                    style: TextStyle(
                      fontSize: 13,
                      fontWeight: FontWeight.w600,
                      color: AppColors.black,
                    ),
                  ),
                  const SizedBox(height: 6),
                  TextField(
                    controller: _descriptionController,
                    maxLines: 3,
                    decoration: const InputDecoration(
                      hintText:
                          'Condition, model year, and any details buyers should know...',
                    ),
                  ),
                  const SizedBox(height: 12),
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
                            setState(() {
                              _province = v;
                              _district = nextDistricts.isNotEmpty
                                  ? nextDistricts.first
                                  : _district;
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
                          onChanged: (v) => setState(() => _district = v),
                        ),
                      ),
                      const SizedBox(width: 8),
                      Expanded(
                        child: LakkiLabeledField(
                          label: 'Area',
                          hintText: 'Lakki City',
                          controller: _areaController,
                        ),
                      ),
                    ],
                  ),
                  CheckboxListTile(
                    value: _useCurrentLocation,
                    onChanged:
                        _detectingLocation ? null : _toggleUseCurrentLocation,
                    contentPadding: EdgeInsets.zero,
                    controlAffinity: ListTileControlAffinity.leading,
                    activeColor: AppColors.primaryGreen,
                    title: Row(
                      children: [
                        Text(
                          'Use my current location',
                          style: TextStyle(
                            fontSize: 13.5,
                            color: Theme.of(context).colorScheme.onSurface,
                          ),
                        ),
                        if (_detectingLocation) ...[
                          const SizedBox(width: 8),
                          const SizedBox(
                            width: 14,
                            height: 14,
                            child: CircularProgressIndicator(strokeWidth: 2),
                          ),
                        ],
                      ],
                    ),
                  ),
                  const SizedBox(height: 6),
                  LakkiLabeledField(
                    label: 'Contact number',
                    hintText: '0300-5551234',
                    controller: _phoneController,
                    keyboardType: TextInputType.phone,
                  ),
                  CheckboxListTile(
                    value: _sameWhatsApp,
                    onChanged: (v) =>
                        setState(() => _sameWhatsApp = v ?? true),
                    contentPadding: EdgeInsets.zero,
                    controlAffinity: ListTileControlAffinity.leading,
                    activeColor: AppColors.primaryGreen,
                    title: const Text(
                      'Same number on WhatsApp',
                      style: TextStyle(fontSize: 13.5, color: AppColors.black),
                    ),
                  ),
                  const SizedBox(height: 6),
                  ElevatedButton(
                    onPressed: _publishBuySell,
                    child: Text(_isEditing ? 'Save Changes' : 'Publish Post'),
                  ),
                ] else ...[
                  Container(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 18,
                      vertical: 22,
                    ),
                    decoration: BoxDecoration(
                      color: AppColors.announcementPalette[_selectedSwatchIndex],
                      borderRadius: BorderRadius.circular(18),
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.center,
                      children: [
                        Text(
                          'Announcement Preview',
                          style: TextStyle(
                            fontSize: 12,
                            fontWeight: FontWeight.w600,
                            color: AppColors.white.withValues(alpha: 0.85),
                          ),
                        ),
                        const SizedBox(height: 10),
                        TextField(
                          controller: _announcementController,
                          maxLines: 4,
                          textAlign: TextAlign.center,
                          style: const TextStyle(
                            fontSize: 17,
                            fontWeight: FontWeight.w700,
                            color: AppColors.white,
                            height: 1.4,
                          ),
                          decoration: InputDecoration(
                            filled: false,
                            border: InputBorder.none,
                            enabledBorder: InputBorder.none,
                            focusedBorder: InputBorder.none,
                            hintText: 'Write your announcement...',
                            hintStyle: TextStyle(
                              color: AppColors.white.withValues(alpha: 0.65),
                            ),
                            contentPadding: EdgeInsets.zero,
                          ),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 14),
                  LakkiFormCard(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          'Card background color',
                          style: TextStyle(
                            fontSize: 13,
                            fontWeight: FontWeight.w600,
                            color: Theme.of(context).colorScheme.onSurface,
                          ),
                        ),
                        const SizedBox(height: 10),
                        Wrap(
                          spacing: 12,
                          runSpacing: 10,
                          children: List.generate(
                            AppColors.announcementPalette.length,
                            (i) => GestureDetector(
                              onTap: () =>
                                  setState(() => _selectedSwatchIndex = i),
                              child: Container(
                                width: 38,
                                height: 38,
                                decoration: BoxDecoration(
                                  color: AppColors.announcementPalette[i],
                                  shape: BoxShape.circle,
                                  border: Border.all(
                                    color: i == _selectedSwatchIndex
                                        ? AppColors.white
                                        : AppColors.charcoal.withValues(
                                            alpha: 0.25,
                                          ),
                                    width: i == _selectedSwatchIndex ? 3 : 1,
                                  ),
                                  boxShadow: i == _selectedSwatchIndex
                                      ? [
                                          BoxShadow(
                                            color: AppColors
                                                .announcementPalette[i]
                                                .withValues(alpha: 0.45),
                                            blurRadius: 6,
                                          ),
                                        ]
                                      : null,
                                ),
                                child: i == _selectedSwatchIndex
                                    ? const Icon(
                                        Icons.check,
                                        size: 18,
                                        color: AppColors.white,
                                      )
                                    : null,
                              ),
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 14),
                  Row(
                    children: [
                      Expanded(
                        child: _CompactDropdown(
                          label: 'District',
                          value: PakistanLocations.allDistricts
                                  .contains(_district)
                              ? _district
                              : PakistanLocations.allDistricts.first,
                          items: PakistanLocations.allDistricts,
                          onChanged: (v) => setState(() => _district = v),
                        ),
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: LakkiLabeledField(
                          label: 'Area',
                          hintText: 'Main Bazar',
                          controller: _areaController,
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 14),
                  ElevatedButton(
                    onPressed: _publishAnnouncement,
                    child: Text(
                      _isEditing ? 'Save Changes' : 'Publish Announcement',
                    ),
                  ),
                ],
              ],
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

class _ModeCard extends StatelessWidget {
  const _ModeCard({
    required this.icon,
    required this.title,
    required this.subtitle,
    required this.selected,
    required this.onTap,
  });

  final IconData icon;
  final String title;
  final String subtitle;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final onSurface = Theme.of(context).colorScheme.onSurface;
    final onSurfaceVariant = Theme.of(context).colorScheme.onSurfaceVariant;
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(16),
      child: Container(
        padding: const EdgeInsets.all(14),
        decoration: BoxDecoration(
          color: selected
              ? AppColors.primaryGreen.withValues(alpha: 0.14)
              : Theme.of(context).cardColor,
          borderRadius: BorderRadius.circular(16),
          border: Border.all(
            color: selected
                ? AppColors.primaryGreen
                : Theme.of(context).dividerColor,
            width: selected ? 1.5 : 1,
          ),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Icon(
              icon,
              size: 20,
              color: selected ? AppColors.primaryGreen : onSurfaceVariant,
            ),
            const SizedBox(height: 8),
            Text(
              title,
              style: TextStyle(
                fontSize: 14.5,
                fontWeight: FontWeight.w700,
                color: onSurface,
              ),
            ),
            Text(
              subtitle,
              style: TextStyle(fontSize: 11.5, color: onSurfaceVariant),
            ),
          ],
        ),
      ),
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
