import 'dart:async';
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
import '../services/media_compression_service.dart';
import '../services/pakistan_location_search_service.dart';
import '../services/watermark_service.dart';
import '../state/app_state.dart';
import '../theme/app_colors.dart';
import '../widgets/cover_photo_crop_dialog.dart';
import '../widgets/main_widgets.dart';
import '../widgets/video_player_box.dart';
import 'category_selection_screen.dart';
import 'profile_sub_screens.dart';
import 'shop_subscription_screens.dart';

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
  String _category = 'Bikes';
  String _subcategory =
      MarketplaceCategories.subcategoriesFor('Bikes').first;
  String _province = 'KPK';
  String _district = 'Lakki Marwat';
  bool _negotiable = true;
  bool _sameWhatsApp = false;
  bool _useCurrentLocation = false;
  bool _detectingLocation = false;
  String? _gpsAddress;
  double? _gpsAccuracy;
  bool _showAreaSuggestions = false;
  bool _showAddMore = false;
  double? _latitude;
  double? _longitude;
  final List<String> _photos = [];
  String? _videoPath;
  String? _videoThumbnailPath;
  int? _videoDurationSeconds;
  final Set<String> _missingFields = <String>{};
  final _mediaKey = GlobalKey();
  final _priceKey = GlobalKey();
  final _phoneKey = GlobalKey();
  final _whatsappKey = GlobalKey();
  final _descKey = GlobalKey();

  // Category-specific "Add More" controllers
  final _brandCtrl = TextEditingController();
  final _modelCtrl = TextEditingController();
  final _yearCtrl = TextEditingController();
  final _mileageCtrl = TextEditingController();
  final _conditionCtrl = TextEditingController(text: 'Used');
  final _fuelTypeCtrl = TextEditingController();
  final _storageCtrl = TextEditingController();
  final _ramCtrl = TextEditingController();
  final _ptaStatusCtrl = TextEditingController();
  final _propertyTypeCtrl = TextEditingController();
  final _propertyAreaCtrl = TextEditingController();
  final _bedroomsCtrl = TextEditingController();
  final _bathroomsCtrl = TextEditingController();
  final _furnishingCtrl = TextEditingController();
  final _warrantyCtrl = TextEditingController();
  final _salaryCtrl = TextEditingController();
  final _dutyTimingCtrl = TextEditingController();
  final _experienceCtrl = TextEditingController();
  final _educationCtrl = TextEditingController();
  final _jobTypeCtrl = TextEditingController();
  bool _chatOnly = false;
  bool _hidePhone = false;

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
      final normalized = MarketplaceCategories.normalizeCategory(item.category);
      _category = MarketplaceCategories.visualCategories
              .any((c) => c.name == normalized)
          ? normalized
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
      _chatOnly = item.chatOnly || item.hidePhone;
      _hidePhone = item.chatOnly || item.hidePhone;
      _salaryCtrl.text = item.attributes['Salary'] ?? '';
      _dutyTimingCtrl.text = item.attributes['Duty Timing'] ?? '';
      _experienceCtrl.text = item.attributes['Experience'] ?? '';
      _educationCtrl.text = item.attributes['Education'] ?? '';
      _jobTypeCtrl.text = item.attributes['Job Type'] ?? '';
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
    _brandCtrl.dispose();
    _modelCtrl.dispose();
    _yearCtrl.dispose();
    _mileageCtrl.dispose();
    _conditionCtrl.dispose();
    _fuelTypeCtrl.dispose();
    _storageCtrl.dispose();
    _ramCtrl.dispose();
    _ptaStatusCtrl.dispose();
    _propertyTypeCtrl.dispose();
    _salaryCtrl.dispose();
    _dutyTimingCtrl.dispose();
    _experienceCtrl.dispose();
    _educationCtrl.dispose();
    _jobTypeCtrl.dispose();
    _propertyAreaCtrl.dispose();
    _bedroomsCtrl.dispose();
    _bathroomsCtrl.dispose();
    _furnishingCtrl.dispose();
    _warrantyCtrl.dispose();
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
      final matchedDistrict = districts.firstWhere(
        (d) => d.toLowerCase() == area.district.toLowerCase(),
        orElse: () => area.district.isNotEmpty
            ? area.district
            : (districts.isNotEmpty ? districts.first : _district),
      );
      setState(() {
        _province = nextProvince;
        _district = matchedDistrict;
        _areaController.text = area.name;
        _latitude = area.latitude;
        _longitude = area.longitude;
        _gpsAddress = area.fullAddress;
        _gpsAccuracy = area.accuracyMeters;
      });
      return;
    }

    setState(() {
      _useCurrentLocation = false;
      _gpsAddress = null;
      _gpsAccuracy = null;
    });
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

  void _clearGpsPin() {
    setState(() {
      _useCurrentLocation = false;
      _gpsAddress = null;
      _gpsAccuracy = null;
      _latitude = null;
      _longitude = null;
    });
  }

  Widget _buildAutoLocationSection(Color onSurface) {
    final accent = Theme.of(context).colorScheme.primary;
    final hasPin =
        _useCurrentLocation && _latitude != null && _longitude != null;
    final address = (_gpsAddress != null && _gpsAddress!.trim().isNotEmpty)
        ? _gpsAddress!
        : '${_areaController.text.trim()}, $_district, $_province';
    final accuracy = _gpsAccuracy;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        OutlinedButton.icon(
          onPressed:
              _detectingLocation ? null : () => _toggleUseCurrentLocation(true),
          icon: _detectingLocation
              ? const SizedBox(
                  width: 16,
                  height: 16,
                  child: CircularProgressIndicator(strokeWidth: 2),
                )
              : Icon(Icons.my_location, size: 18, color: accent),
          label: Text(
            _detectingLocation
                ? 'Getting precise location...'
                : 'Auto Location',
            style: TextStyle(
              fontSize: 13,
              fontWeight: FontWeight.w600,
              color: onSurface,
            ),
          ),
          style: OutlinedButton.styleFrom(
            visualDensity: VisualDensity.compact,
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(10),
            ),
          ),
        ),
        if (hasPin) ...[
          const SizedBox(height: 8),
          Container(
            width: double.infinity,
            padding: const EdgeInsets.fromLTRB(12, 10, 4, 10),
            decoration: BoxDecoration(
              color: accent.withValues(alpha: 0.08),
              borderRadius: BorderRadius.circular(10),
              border: Border.all(color: accent.withValues(alpha: 0.25)),
            ),
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Padding(
                  padding: const EdgeInsets.only(top: 2),
                  child: Icon(Icons.location_on, size: 18, color: accent),
                ),
                const SizedBox(width: 8),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        address,
                        style: TextStyle(
                          fontSize: 12.5,
                          fontWeight: FontWeight.w600,
                          color: onSurface,
                        ),
                      ),
                      const SizedBox(height: 4),
                      Text(
                        'GPS Pin Attached (${_latitude!.toStringAsFixed(4)}, '
                        '${_longitude!.toStringAsFixed(4)})'
                        '${accuracy != null ? '  \u00B1${accuracy.round()} m' : ''}',
                        style: TextStyle(
                          fontSize: 11.5,
                          fontWeight: FontWeight.w600,
                          color: accent,
                        ),
                      ),
                    ],
                  ),
                ),
                IconButton(
                  tooltip: 'Remove location',
                  visualDensity: VisualDensity.compact,
                  icon: Icon(Icons.close, size: 18, color: accent),
                  onPressed: _clearGpsPin,
                ),
              ],
            ),
          ),
        ],
      ],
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
      final compressed = await MediaCompressionService.compressImage(path);
      final watermarked =
          await WatermarkService.applyProductWatermark(compressed);
      if (!mounted) return;
      setState(() {
        _photos.add(watermarked);
        _missingFields.remove('media');
      });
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
      final valid = paths
          .where(BackendService.isSupportedImagePath)
          .take(remaining)
          .toList();
      if (valid.length < paths.length) {
        _showError(l10n.t('invalid_image_format'));
      }
      final watermarkedList = <String>[];
      for (final p in valid) {
        final compressed = await MediaCompressionService.compressImage(p);
        watermarkedList.add(
          await WatermarkService.applyProductWatermark(compressed),
        );
      }
      if (!mounted) return;
      setState(() {
        _photos.addAll(watermarkedList);
        _missingFields.remove('media');
      });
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

  Map<String, String> _collectAttributes() {
    final map = <String, String>{};
    void put(String key, String value) {
      final v = value.trim();
      if (v.isNotEmpty) map[key] = v;
    }

    final cat = MarketplaceCategories.normalizeCategory(_category);
    if (cat == 'Vehicles' || cat == 'Bikes') {
      put('Brand', _brandCtrl.text);
      put('Model', _modelCtrl.text);
      put('Year', _yearCtrl.text);
      put('Mileage', _mileageCtrl.text);
      put('Condition', _conditionCtrl.text);
      put('Fuel Type', _fuelTypeCtrl.text);
    } else if (cat == 'Mobiles') {
      put('Brand', _brandCtrl.text);
      put('Model', _modelCtrl.text);
      put('Storage', _storageCtrl.text);
      put('RAM', _ramCtrl.text);
      put('Condition', _conditionCtrl.text);
      put('PTA Status', _ptaStatusCtrl.text);
    } else if (cat == 'Property' ||
        cat == 'Property for Sale' ||
        cat == 'Property for Rent') {
      put('Property Type', _propertyTypeCtrl.text);
      put('Area', _propertyAreaCtrl.text);
      put('Bedrooms', _bedroomsCtrl.text);
      put('Bathrooms', _bathroomsCtrl.text);
      put('Condition', _conditionCtrl.text);
      put('Furnishing Status', _furnishingCtrl.text);
    } else if (cat == 'Jobs') {
      put('Salary', _salaryCtrl.text);
      put('Duty Timing', _dutyTimingCtrl.text);
      put('Experience', _experienceCtrl.text);
      put('Education', _educationCtrl.text);
      put('Job Type', _jobTypeCtrl.text);
    } else if (cat == 'Electronics & Home Appliances') {
      put('Brand', _brandCtrl.text);
      put('Model', _modelCtrl.text);
      put('Condition', _conditionCtrl.text);
      put('Warranty', _warrantyCtrl.text);
    } else if (cat == 'Furniture & Home Decor') {
      put('Material', _modelCtrl.text);
      put('Size', _storageCtrl.text);
      put('Condition', _conditionCtrl.text);
    } else if (cat == 'Fashion & Beauty') {
      put('Brand', _brandCtrl.text);
      put('Size', _storageCtrl.text);
      put('Condition', _conditionCtrl.text);
    } else if (cat == 'Services') {
      put('Service Type', _modelCtrl.text);
      put('Experience', _experienceCtrl.text);
      put('Availability', _dutyTimingCtrl.text);
    } else if (cat == 'Business, Industrial & Agriculture') {
      put('Equipment / Type', _modelCtrl.text);
      put('Origin', _brandCtrl.text);
      put('Condition', _conditionCtrl.text);
    } else if (cat == 'Books, Sports & Hobbies') {
      put('Item Type', _modelCtrl.text);
      put('Condition', _conditionCtrl.text);
    } else if (cat == 'Kids') {
      put('Age Group', _storageCtrl.text);
      put('Brand', _brandCtrl.text);
      put('Condition', _conditionCtrl.text);
    } else {
      put('Brand', _brandCtrl.text);
      put('Condition', _conditionCtrl.text);
    }
    return map;
  }

  String _titleHintForCategory() {
    final cat = MarketplaceCategories.normalizeCategory(_category);
    switch (cat) {
      case 'Mobiles':
        return 'e.g., iPhone 14 Pro Max 256GB PTA';
      case 'Vehicles':
        return 'e.g., Toyota Corolla GLi 2020';
      case 'Property for Sale':
        return 'e.g., 5 Marla House for Sale';
      case 'Property for Rent':
        return 'e.g., 10 Marla Upper Portion for Rent';
      case 'Electronics & Home Appliances':
        return 'e.g., Haier 1.5 Ton Inverter AC';
      case 'Bikes':
        return 'e.g., Honda CG 125 2023';
      case 'Business, Industrial & Agriculture':
        return 'e.g., 5KW Solar Inverter / Shop Counter';
      case 'Services':
        return 'e.g., AC Repair & Home Electrician';
      case 'Jobs':
        return 'e.g., Delivery Rider / Office Boy Required';
      case 'Animals':
        return 'e.g., Sahiwal Cow / Persian Cat';
      case 'Furniture & Home Decor':
        return 'e.g., 7 Seater Sofa Set';
      case 'Fashion & Beauty':
        return 'e.g., Men Stitched Suit / Wrist Watch';
      case 'Books, Sports & Hobbies':
        return 'e.g., English Willow Cricket Bat';
      case 'Kids':
        return 'e.g., Baby Stroller / Kids Bicycle';
      default:
        return 'e.g., Enter a short title';
    }
  }

  Widget _buildAttrField(String label, TextEditingController ctrl, String hint) {
    return Padding(
      padding: const EdgeInsets.only(top: 8),
      child: TextField(
        controller: ctrl,
        style: const TextStyle(fontSize: 13),
        decoration: InputDecoration(
          isDense: true,
          contentPadding:
              const EdgeInsets.symmetric(horizontal: 10, vertical: 9),
          labelText: label,
          hintText: hint,
        ),
      ),
    );
  }

  Widget _buildAttrDropdown(
      String label, TextEditingController ctrl, List<String> options) {
    final current = ctrl.text.trim();
    final items = <String>[
      ...options,
      if (current.isNotEmpty && !options.contains(current)) current,
    ];
    return Padding(
      padding: const EdgeInsets.only(top: 8),
      child: DropdownButtonFormField<String>(
        initialValue: current.isNotEmpty ? current : null,
        isExpanded: true,
        isDense: true,
        decoration: InputDecoration(
          isDense: true,
          contentPadding:
              const EdgeInsets.symmetric(horizontal: 10, vertical: 9),
          labelText: label,
        ),
        style: TextStyle(
          fontSize: 13,
          color: Theme.of(context).colorScheme.onSurface,
        ),
        items: items
            .map((opt) => DropdownMenuItem<String>(
                  value: opt,
                  child: Text(
                    opt,
                    overflow: TextOverflow.ellipsis,
                  ),
                ))
            .toList(),
        onChanged: (val) {
          setState(() {
            ctrl.text = val ?? '';
          });
        },
      ),
    );
  }

  List<Widget> _buildCategorySpecificFields() {
    final cat = MarketplaceCategories.normalizeCategory(_category);
    const years = [
      '2026', '2025', '2024', '2023', '2022', '2021', '2020',
      '2019', '2018', '2017', '2016', '2015', '2014', '2013',
      '2012', '2011', '2010', '2005 - 2009', '2000 - 2004', 'Before 2000',
    ];
    const vehicleConditions = [
      'New / Zero Meter',
      'Used - Excellent',
      'Used - Good',
      'Used - Fair',
      'Needs Work',
    ];
    const techConditions = [
      'Brand New',
      'Like New (10/10)',
      'Used - Good',
      'Used - Fair',
      'For Parts',
    ];
    const propertyConditions = [
      'Brand New',
      'Renovated',
      'Well Maintained',
      'Under Construction',
    ];
    const animalConditions = [
      'Healthy & Vaccinated',
      'Young',
      'Adult',
      'Milking / Pregnant',
    ];
    const generalConditions = ['New', 'Like New', 'Used', 'Refurbished'];

    if (cat == 'Vehicles') {
      return [
        _buildAttrDropdown('Brand', _brandCtrl, const [
          'Toyota', 'Honda', 'Suzuki', 'Kia', 'Hyundai', 'Changan',
          'MG', 'Daihatsu', 'Nissan', 'Mitsubishi', 'BMW', 'Mercedes', 'Other',
        ]),
        _buildAttrDropdown('Model', _modelCtrl, const [
          'Corolla', 'Yaris', 'Civic', 'City', 'Alto', 'Cultus', 'Wagon R',
          'Swift', 'Mehran', 'Sportage', 'Tucson', 'Alsvin', 'Mira', 'Other',
        ]),
        _buildAttrDropdown('Year', _yearCtrl, years),
        _buildAttrField('Mileage', _mileageCtrl, 'e.g., 25,000 km'),
        _buildAttrDropdown('Condition', _conditionCtrl, vehicleConditions),
        _buildAttrDropdown('Fuel Type', _fuelTypeCtrl, const [
          'Petrol', 'Diesel', 'Hybrid', 'Electric', 'CNG', 'Other',
        ]),
      ];
    }
    if (cat == 'Bikes') {
      return [
        _buildAttrDropdown('Brand', _brandCtrl, const [
          'Honda', 'Yamaha', 'Suzuki', 'United', 'Road Prince',
          'Super Power', 'Unique', 'Hi-Speed', 'Benelli', 'Other',
        ]),
        _buildAttrDropdown('Model', _modelCtrl, const [
          'CD 70', 'Pridor', 'CG 125', 'CB 150F', 'YBR 125', 'YBR 125G',
          'GS 150', 'GD 110S', 'US 70', 'Other',
        ]),
        _buildAttrDropdown('Year', _yearCtrl, years),
        _buildAttrField('Mileage', _mileageCtrl, 'e.g., 12,000 km'),
        _buildAttrDropdown('Condition', _conditionCtrl, vehicleConditions),
        _buildAttrDropdown('Fuel Type', _fuelTypeCtrl, const [
          'Petrol', 'Electric', 'Other',
        ]),
      ];
    }
    if (cat == 'Mobiles') {
      return [
        _buildAttrDropdown('Brand', _brandCtrl, const [
          'Apple', 'Samsung', 'Xiaomi', 'Oppo', 'Vivo', 'Realme',
          'Infinix', 'Tecno', 'OnePlus', 'Google Pixel', 'Nokia', 'Other',
        ]),
        _buildAttrDropdown('Model', _modelCtrl, const [
          'iPhone 15', 'iPhone 14', 'iPhone 13', 'iPhone 12', 'iPhone 11',
          'Galaxy S24', 'Galaxy S23', 'Galaxy A54', 'Galaxy A34',
          'Redmi Note 13', 'Redmi Note 12', 'Other',
        ]),
        _buildAttrDropdown('Storage', _storageCtrl, const [
          '32 GB', '64 GB', '128 GB', '256 GB', '512 GB', '1 TB', 'Other',
        ]),
        _buildAttrDropdown('RAM', _ramCtrl, const [
          '2 GB', '3 GB', '4 GB', '6 GB', '8 GB', '12 GB', '16 GB', 'Other',
        ]),
        _buildAttrDropdown('Condition', _conditionCtrl, techConditions),
        _buildAttrDropdown('PTA Status', _ptaStatusCtrl, const [
          'PTA Approved', 'Non-PTA', 'JV / Factory Unlock', 'Other',
        ]),
      ];
    }
    if (cat == 'Property' ||
        cat == 'Property for Sale' ||
        cat == 'Property for Rent') {
      return [
        _buildAttrDropdown('Property Type', _propertyTypeCtrl, const [
          'House', 'Flat / Apartment', 'Residential Plot', 'Commercial Plot',
          'Shop', 'Office', 'Portion', 'Farmhouse', 'Other',
        ]),
        _buildAttrDropdown('Area', _propertyAreaCtrl, const [
          '3 Marla', '5 Marla', '7 Marla', '10 Marla', '1 Kanal',
          '2 Kanal', '500 Sq. Ft.', '1000 Sq. Ft.', 'Other',
        ]),
        _buildAttrDropdown('Bedrooms', _bedroomsCtrl, const [
          'Studio', '1', '2', '3', '4', '5', '6+',
        ]),
        _buildAttrDropdown('Bathrooms', _bathroomsCtrl, const [
          '1', '2', '3', '4', '5', '6+',
        ]),
        _buildAttrDropdown('Condition', _conditionCtrl, propertyConditions),
        _buildAttrDropdown('Furnishing Status', _furnishingCtrl, const [
          'Furnished', 'Semi-Furnished', 'Unfurnished',
        ]),
      ];
    }
    if (cat == 'Electronics & Home Appliances') {
      return [
        _buildAttrDropdown('Brand', _brandCtrl, const [
          'Dell', 'HP', 'Lenovo', 'Apple', 'Samsung', 'LG', 'Haier',
          'Dawlance', 'Orient', 'Gree', 'Sony', 'TCL', 'Other',
        ]),
        _buildAttrDropdown('Model', _modelCtrl, const [
          'Standard', 'Pro / Slim', 'Inverter', 'Smart / 4K', 'Gaming', 'Other',
        ]),
        _buildAttrDropdown('Condition', _conditionCtrl, techConditions),
        _buildAttrDropdown('Warranty', _warrantyCtrl, const [
          'No Warranty', '1 Month', '3 Months', '6 Months', '1 Year',
          '2 Years+', 'Brand Warranty',
        ]),
      ];
    }
    if (cat == 'Animals') {
      return [
        _buildAttrDropdown('Brand (optional)', _brandCtrl, const [
          'Local Breed', 'Sahiwal', 'Friesian', 'Crossbred', 'Persian', 'Other',
        ]),
        _buildAttrDropdown('Condition', _conditionCtrl, animalConditions),
      ];
    }
    if (cat == 'Jobs') {
      return [
        _buildAttrField('Salary (optional)', _salaryCtrl, 'e.g., PKR 35,000 / month'),
        _buildAttrDropdown('Duty Timing', _dutyTimingCtrl, const [
          'Day Shift (9 AM - 5 PM)',
          'Night Shift',
          '8 Hours',
          '10 Hours',
          '12 Hours',
          'Flexible',
          'Other',
        ]),
        _buildAttrDropdown('Experience', _experienceCtrl, const [
          'Fresher / No Experience',
          'Less than 1 Year',
          '1 - 2 Years',
          '3 - 5 Years',
          '5+ Years',
        ]),
        _buildAttrDropdown('Education', _educationCtrl, const [
          'No Formal Education',
          'Primary / Middle',
          'Matric',
          'Intermediate',
          'Bachelor\'s',
          'Master\'s',
          'Other',
        ]),
        _buildAttrDropdown('Job Type', _jobTypeCtrl, const [
          'Full Time',
          'Part Time',
          'Contract',
          'Daily Wage',
          'Internship',
        ]),
      ];
    }
    if (cat == 'Furniture & Home Decor') {
      return [
        _buildAttrDropdown('Material', _modelCtrl, const [
          'Sheesham Wood', 'Oak / Pine', 'MDF / Laminated', 'Metal / Steel',
          'Fabric / Velvet', 'Leather', 'Other',
        ]),
        _buildAttrDropdown('Size / Seating', _storageCtrl, const [
          'Single', 'Double / Queen', 'King Size', '3-Seater', '5-Seater',
          '7-Seater', 'Standard', 'Other',
        ]),
        _buildAttrDropdown('Condition', _conditionCtrl, generalConditions),
      ];
    }
    if (cat == 'Fashion & Beauty') {
      return [
        _buildAttrDropdown('Brand (optional)', _brandCtrl, const [
          'Khaadi', 'J.', 'Gul Ahmed', 'Sapphire', 'Nike', 'Adidas',
          'Local / Unbranded', 'Imported', 'Other',
        ]),
        _buildAttrDropdown('Size', _storageCtrl, const [
          'XS', 'S', 'M', 'L', 'XL', 'XXL', 'Free Size', 'Standard',
        ]),
        _buildAttrDropdown('Condition', _conditionCtrl, generalConditions),
      ];
    }
    if (cat == 'Services') {
      return [
        _buildAttrDropdown('Service Type', _modelCtrl, const [
          'Home Repair & Plumbing', 'Electrician & AC', 'Transport & Shifting',
          'Tuition & Training', 'Cleaning', 'Other',
        ]),
        _buildAttrDropdown('Experience', _experienceCtrl, const [
          'Less than 1 Year', '1 - 3 Years', '3 - 5 Years', '5+ Years',
        ]),
        _buildAttrDropdown('Availability', _dutyTimingCtrl, const [
          'Full Day', 'Morning', 'Evening', '24/7', 'By Appointment',
        ]),
      ];
    }
    if (cat == 'Business, Industrial & Agriculture') {
      return [
        _buildAttrDropdown('Equipment / Type', _modelCtrl, const [
          'Industrial Machine', 'Tractor / Farm Tool', 'Shop Setup',
          'Seeds / Fertilizer', 'Raw Material', 'Other',
        ]),
        _buildAttrDropdown('Origin / Brand', _brandCtrl, const [
          'Pakistani', 'Imported', 'Chinese', 'European', 'Other',
        ]),
        _buildAttrDropdown('Condition', _conditionCtrl, generalConditions),
      ];
    }
    if (cat == 'Books, Sports & Hobbies') {
      return [
        _buildAttrDropdown('Item Type', _modelCtrl, const [
          'Books & Notes', 'Cricket Gear', 'Football / Sports',
          'Gym & Fitness', 'Musical Instrument', 'Other',
        ]),
        _buildAttrDropdown('Condition', _conditionCtrl, generalConditions),
      ];
    }
    if (cat == 'Kids') {
      return [
        _buildAttrDropdown('Age Group', _storageCtrl, const [
          '0 - 1 Year', '1 - 3 Years', '3 - 6 Years', '6 - 10 Years', '10+ Years',
        ]),
        _buildAttrDropdown('Brand (optional)', _brandCtrl, const [
          'Local', 'Imported', 'Branded', 'Other',
        ]),
        _buildAttrDropdown('Condition', _conditionCtrl, generalConditions),
      ];
    }
    return [
      _buildAttrDropdown('Brand (optional)', _brandCtrl, const [
        'Local', 'Imported', 'Branded', 'Custom / Handmade', 'Other',
      ]),
      _buildAttrDropdown('Condition', _conditionCtrl, generalConditions),
    ];
  }

  String _titleFromDescription(String description) {
    final cleaned = description.trim();
    if (cleaned.isEmpty) return '';
    final firstLine = cleaned.split(RegExp(r'\r?\n')).first.trim();
    final words =
        firstLine.split(RegExp(r'\s+')).where((w) => w.isNotEmpty).toList();
    if (words.isEmpty) return '';
    final snippet = words.take(6).join(' ');
    if (snippet.length <= 45) return snippet;
    return '${snippet.substring(0, 42).trimRight()}...';
  }

  Future<void> _pickVideoThumbnail() async {
    try {
      final picked = await _picker.pickImage(
        source: ImageSource.gallery,
        imageQuality: 85,
      );
      if (picked == null || !mounted) return;
      final compressed =
          await MediaCompressionService.compressImage(picked.path);
      if (!mounted) return;
      setState(() => _videoThumbnailPath = compressed);
    } catch (_) {}
  }

  Future<void> _publishBuySell() async {
    final l10n = AppLocalizations.of(context);
    final isUr = AppScope.of(context).isUrdu;
    final rawTitle = _titleController.text.trim();
    final rawDesc = _descriptionController.text.trim();
    final effectiveTitle =
        rawTitle.isNotEmpty ? rawTitle : _titleFromDescription(rawDesc);
    final urTitle = isUr ? effectiveTitle : _titleUrController.text.trim();
    final price = int.tryParse(_priceController.text.trim()) ?? 0;
    final isJob = MarketplaceCategories.normalizeCategory(_category) == 'Jobs';
    final phoneText = _phoneController.text.trim();
    final whatsappText = _whatsappController.text.trim();

    final missing = <String>{};
    GlobalKey? firstKey;
    String? firstMsg;

    void markMissing(String key, GlobalKey gKey, String msg) {
      missing.add(key);
      firstKey ??= gKey;
      firstMsg ??= msg;
    }

    if (_photos.isEmpty && _videoPath == null) {
      markMissing('media', _mediaKey, 'Please add at least 1 photo or a video');
    }
    if (!isJob && price <= 0) {
      markMissing('price', _priceKey, l10n.t('enter_valid_price_error'));
    }
    if (!_chatOnly &&
        phoneText.replaceAll(RegExp(r'[^0-9]'), '').length < 10) {
      markMissing('phone', _phoneKey, 'Please enter a valid contact number.');
    }
    if (!_chatOnly &&
        !_sameWhatsApp &&
        whatsappText.replaceAll(RegExp(r'[^0-9]'), '').length < 10) {
      markMissing(
        'whatsapp',
        _whatsappKey,
        'Please enter a valid WhatsApp number.',
      );
    }
    if (effectiveTitle.isEmpty) {
      markMissing(
        'desc',
        _descKey,
        'Please enter a description or product title.',
      );
    }

    if (missing.isNotEmpty) {
      setState(() {
        _missingFields
          ..clear()
          ..addAll(missing);
      });
      if (firstKey?.currentContext != null) {
        Scrollable.ensureVisible(
          firstKey!.currentContext!,
          duration: const Duration(milliseconds: 250),
          alignment: 0.2,
        );
      }
      _showError(firstMsg!);
      return;
    }
    setState(() => _missingFields.clear());

    setState(() {
      _isUploading = true;
      _uploadProgress = 0.35;
    });
    String? finalVideoPath = _videoPath;
    if (finalVideoPath != null && finalVideoPath.isNotEmpty) {
      finalVideoPath =
          await MediaCompressionService.compressVideo(finalVideoPath);
    }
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

    final attributes = _collectAttributes();
    final result = _isEditing
        ? AppScope.of(context).updatePost(
            id: widget.editingListing!.id,
            title: effectiveTitle,
            pricePkr: price,
            category: _category,
            subcategory: _subcategory,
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
            videoUrl: finalVideoPath,
            videoThumbnailPath: _videoThumbnailPath,
            videoDurationSeconds: _videoDurationSeconds,
            clearVideo: _videoPath == null,
            chatOnly: _chatOnly,
            hidePhone: _hidePhone,
            attributes: attributes,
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
            videoUrl: finalVideoPath,
            videoThumbnailPath: _videoThumbnailPath,
            videoDurationSeconds: _videoDurationSeconds,
            chatOnly: _chatOnly,
            hidePhone: _hidePhone,
            attributes: attributes,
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
    _videoThumbnailPath = null;
    _videoDurationSeconds = null;
    if (result.errorKey != null &&
        result.errorKey!.startsWith('payment_required:')) {
      final createdId = result.errorKey!.split(':').last;
      widget.onPublished?.call();
      Navigator.of(context).push(
        MaterialPageRoute<void>(
          builder: (_) => AdPaymentScreen(listingId: createdId),
        ),
      );
      return;
    }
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
    widget.onPublished?.call();
    Navigator.of(context).push(
      MaterialPageRoute<void>(builder: (_) => const MyPostsScreen()),
    );
  }

  List<PakistanArea> _matchingLocations(String query) {
    final q = query.trim().toLowerCase();
    final districtAreas = PakistanLocations.allAreas
        .where((a) => a.district == _district && a.province == _province)
        .toList();
    if (q.isEmpty) {
      return districtAreas;
    }
    final inDistrict = districtAreas
        .where((a) => a.name.toLowerCase().contains(q))
        .toList();
    final others = PakistanLocations.allAreas.where((a) {
      if (a.district == _district && a.province == _province) return false;
      return a.name.toLowerCase().contains(q) ||
          a.district.toLowerCase().contains(q) ||
          a.province.toLowerCase().contains(q);
    }).toList();
    return [...inDistrict, ...others];
  }

  Future<void> _openDistrictPickerSheet() async {
    var query = '';
    final allDistricts = PakistanLocations.allDistricts;
    final selected = await showModalBottomSheet<String>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Theme.of(context).cardColor,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(18)),
      ),
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setModalState) {
          final filtered = allDistricts
              .where(
                (d) =>
                    query.trim().isEmpty ||
                    d.toLowerCase().contains(query.trim().toLowerCase()),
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
                      'Select District / ضلع منتخب کریں',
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
                        hintText: 'Search district...',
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
                              child: Text('No matching district found.'),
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
                                final district = filtered[i];
                                final province =
                                    PakistanLocations.provinceForDistrict(
                                        district);
                                final isCurrent = _district == district;
                                return ListTile(
                                  dense: true,
                                  title: Text(
                                    district,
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
                                  subtitle: Text(
                                    province,
                                    style: const TextStyle(fontSize: 11.5),
                                  ),
                                  trailing: isCurrent
                                      ? const Icon(
                                          Icons.check,
                                          color: AppColors.primaryGreen,
                                          size: 18,
                                        )
                                      : null,
                                  onTap: () => Navigator.of(ctx).pop(district),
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
    final nextProvince = PakistanLocations.provinceForDistrict(selected);
    final nextAreas = PakistanLocations.areasFor(
      nextProvince,
      selected,
    ).where((a) => a != 'All Areas').toList();
    setState(() {
      _province = nextProvince;
      _district = selected;
      _areaController.text = nextAreas.isNotEmpty ? nextAreas.first : 'Other';
    });
  }

  Future<void> _openAreaPickerSheet(List<String> areas) async {
    var query = '';
    var searching = false;
    String? searchError;
    var dynamicResults = <LocationSuggestion>[];
    final sessionToken = PakistanLocationSearchService.newSessionToken();
    Timer? debounce;
    final allAreas = PakistanLocations.allAreas;
    final selected = await showModalBottomSheet<PakistanArea?>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Theme.of(context).cardColor,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(18)),
      ),
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setModalState) {
          final q = query.trim().toLowerCase();
          final localMatches = q.isEmpty
              ? allAreas.where((a) => a.district == _district).toList()
              : allAreas
                  .where((a) =>
                      a.name.toLowerCase().contains(q) ||
                      a.district.toLowerCase().contains(q) ||
                      a.province.toLowerCase().contains(q))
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
                height: 460,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'Select Area / علاقہ منتخب کریں',
                      style: TextStyle(
                        fontSize: 16,
                        fontWeight: FontWeight.w700,
                        color: Theme.of(ctx).colorScheme.onSurface,
                      ),
                    ),
                    const SizedBox(height: 10),
                    TextField(
                      onChanged: (v) {
                        setModalState(() {
                          query = v;
                          searchError = null;
                        });
                        debounce?.cancel();
                        final trimmed = v.trim();
                        if (trimmed.length < 2) {
                          setModalState(() {
                            searching = false;
                            dynamicResults = const [];
                          });
                          return;
                        }
                        setModalState(() => searching = true);
                        debounce = Timer(
                          const Duration(milliseconds: 350),
                          () async {
                            try {
                              final results =
                                  await PakistanLocationSearchService.search(
                                trimmed,
                                districtHint: _district,
                                sessionToken: sessionToken,
                              );
                              if (!ctx.mounted) return;
                              setModalState(() {
                                dynamicResults = results;
                                searching = false;
                              });
                            } catch (_) {
                              if (!ctx.mounted) return;
                              setModalState(() {
                                searching = false;
                                searchError =
                                    'Could not fetch online suggestions.';
                              });
                            }
                          },
                        );
                      },
                      decoration: const InputDecoration(
                        hintText:
                            'Search any city, sector, colony or village...',
                        prefixIcon: Icon(
                          Icons.search,
                          color: AppColors.primaryGreen,
                        ),
                        isDense: true,
                      ),
                    ),
                    if (searching) ...[
                      const SizedBox(height: 6),
                      const LinearProgressIndicator(
                        minHeight: 2,
                        color: AppColors.primaryGreen,
                      ),
                    ],
                    if (searchError != null) ...[
                      const SizedBox(height: 6),
                      Text(
                        searchError!,
                        style: const TextStyle(
                          fontSize: 11.5,
                          color: AppColors.accentRed,
                        ),
                      ),
                    ],
                    const SizedBox(height: 8),
                    Expanded(
                      child: ListView(
                        children: [
                          if (dynamicResults.isNotEmpty) ...[
                            ...dynamicResults.map(
                              (s) => ListTile(
                                dense: true,
                                leading: const Icon(
                                  Icons.location_on_outlined,
                                  color: AppColors.primaryGreen,
                                  size: 18,
                                ),
                                title: Text(
                                  s.name,
                                  style: const TextStyle(
                                    fontWeight: FontWeight.w600,
                                  ),
                                ),
                                subtitle: Text(
                                  s.parentLocation,
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                  style: const TextStyle(fontSize: 11.5),
                                ),
                                onTap: () async {
                                  final detailed =
                                      await PakistanLocationSearchService
                                          .fetchGooglePlaceDetails(
                                    s,
                                    sessionToken: sessionToken,
                                  );
                                  if (!ctx.mounted) return;
                                  final chosen = detailed ?? s;
                                  Navigator.of(ctx).pop(
                                    PakistanArea(
                                      name: chosen.name,
                                      district: chosen.district,
                                      province: chosen.province,
                                      latitude: chosen.latitude ?? 32.6079,
                                      longitude: chosen.longitude ?? 70.9114,
                                    ),
                                  );
                                },
                              ),
                            ),
                            const Divider(height: 1),
                          ],
                          ...localMatches.map((area) {
                            final isCurrent =
                                _areaController.text.trim() == area.name &&
                                    _district == area.district;
                            return ListTile(
                              dense: true,
                              title: Text(
                                area.name,
                                style: TextStyle(
                                  fontWeight: isCurrent
                                      ? FontWeight.w700
                                      : FontWeight.w500,
                                  color: isCurrent
                                      ? AppColors.primaryGreen
                                      : Theme.of(ctx).colorScheme.onSurface,
                                ),
                              ),
                              subtitle: Text(
                                '${area.district}, ${area.province}',
                                style: const TextStyle(fontSize: 11.5),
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
                          }),
                          if (q.isNotEmpty)
                            ListTile(
                              dense: true,
                              leading: const Icon(
                                Icons.add_location_alt_outlined,
                                color: AppColors.primaryGreen,
                                size: 18,
                              ),
                              title: Text('Use custom location: "${query.trim()}"'),
                              subtitle: Text('$_district, $_province'),
                              onTap: () => Navigator.of(ctx).pop(
                                PakistanArea(
                                  name: query.trim(),
                                  district: _district,
                                  province: _province,
                                  latitude: _latitude ?? 32.6079,
                                  longitude: _longitude ?? 70.9114,
                                ),
                              ),
                            ),
                        ],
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
    debounce?.cancel();
    if (!mounted || selected == null) return;
    setState(() {
      _province = selected.province;
      _district = selected.district;
      _areaController.text = selected.name;
      _latitude = selected.latitude;
      _longitude = selected.longitude;
      _useCurrentLocation = false;
      _gpsAddress = null;
      _gpsAccuracy = null;
    });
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
            child: Theme(
              data: Theme.of(context).copyWith(
                inputDecorationTheme:
                    Theme.of(context).inputDecorationTheme.copyWith(
                          fillColor: Theme.of(context).cardColor,
                        ),
              ),
              child: SingleChildScrollView(
              physics: const ClampingScrollPhysics(),
              padding: const EdgeInsets.fromLTRB(14, 8, 14, 10),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Container(
                    key: _mediaKey,
                    padding: const EdgeInsets.fromLTRB(10, 8, 10, 8),
                    decoration: BoxDecoration(
                      color: Theme.of(context).cardColor,
                      borderRadius: BorderRadius.circular(12),
                      border: Border.all(
                        color: _missingFields.contains('media')
                            ? AppColors.accentRed
                            : Theme.of(context).dividerColor,
                        width: _missingFields.contains('media') ? 1.5 : 1,
                      ),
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
                                          width: 72,
                                          height: 62,
                                          fit: BoxFit.cover,
                                        ),
                                      ),
                                      if (i == 0)
                                        Positioned(
                                          left: 4,
                                          right: 4,
                                          bottom: 4,
                                          child: GestureDetector(
                                            onTap: () async {
                                              final cropped =
                                                  await CoverPhotoCropDialog
                                                      .show(
                                                context,
                                                _photos[i],
                                              );
                                              if (cropped != null && mounted) {
                                                setState(
                                                  () => _photos[i] = cropped,
                                                );
                                              }
                                            },
                                            child: Container(
                                              padding:
                                                  const EdgeInsets.symmetric(
                                                horizontal: 4,
                                                vertical: 2,
                                              ),
                                              decoration: BoxDecoration(
                                                color: AppColors.primaryGreen,
                                                borderRadius:
                                                    BorderRadius.circular(5),
                                              ),
                                              child: const Row(
                                                mainAxisAlignment:
                                                    MainAxisAlignment.center,
                                                mainAxisSize: MainAxisSize.min,
                                                children: [
                                                  Icon(
                                                    Icons.crop_rounded,
                                                    size: 10,
                                                    color: AppColors.white,
                                                  ),
                                                  SizedBox(width: 2),
                                                  Flexible(
                                                    child: Text(
                                                      'Cover • Adjust',
                                                      textAlign:
                                                          TextAlign.center,
                                                      maxLines: 1,
                                                      overflow:
                                                          TextOverflow.ellipsis,
                                                      style: TextStyle(
                                                        fontSize: 9.5,
                                                        fontWeight:
                                                            FontWeight.w700,
                                                        color: AppColors.white,
                                                      ),
                                                    ),
                                                  ),
                                                ],
                                              ),
                                            ),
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
                                maxHeight: 155,
                                allowRotation: false,
                              ),
                              Positioned(
                                top: 6,
                                right: 6,
                                child: GestureDetector(
                                  onTap: () => setState(() {
                                    _videoPath = null;
                                    _videoThumbnailPath = null;
                                  }),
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
                  Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Expanded(
                        flex: 6,
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              'Category / کیٹیگری',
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
                                height: 42,
                                padding:
                                    const EdgeInsets.symmetric(horizontal: 8),
                                decoration: BoxDecoration(
                                  color: Theme.of(context).cardColor,
                                  borderRadius: BorderRadius.circular(10),
                                  border: Border.all(
                                    color: Theme.of(context).dividerColor,
                                  ),
                                ),
                                child: Row(
                                  children: [
                                    Container(
                                      width: 28,
                                      height: 28,
                                      padding: const EdgeInsets.all(2),
                                      decoration: BoxDecoration(
                                        color: Colors.white,
                                        borderRadius: BorderRadius.circular(6),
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
                                    const SizedBox(width: 6),
                                    Expanded(
                                      child: Column(
                                        mainAxisAlignment:
                                            MainAxisAlignment.center,
                                        crossAxisAlignment:
                                            CrossAxisAlignment.start,
                                        children: [
                                          Text(
                                            _category,
                                            maxLines: 1,
                                            overflow: TextOverflow.ellipsis,
                                            style: TextStyle(
                                              fontSize: 12,
                                              fontWeight: FontWeight.w700,
                                              color: onSurface,
                                            ),
                                          ),
                                          Text(
                                            _subcategory,
                                            maxLines: 1,
                                            overflow: TextOverflow.ellipsis,
                                            style: TextStyle(
                                              fontSize: 10.5,
                                              color: onSurfaceVariant,
                                            ),
                                          ),
                                        ],
                                      ),
                                    ),
                                    if (!_isEditing)
                                      const Icon(
                                        Icons.chevron_right,
                                        size: 18,
                                        color: AppColors.primaryGreen,
                                      ),
                                  ],
                                ),
                              ),
                            ),
                          ],
                        ),
                      ),
                      const SizedBox(width: 8),
                      Expanded(
                        flex: 5,
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              'Price / قیمت',
                              style: TextStyle(
                                fontSize: 12,
                                fontWeight: FontWeight.w600,
                                color: onSurface,
                              ),
                            ),
                            const SizedBox(height: 4),
                            TextField(
                              key: _priceKey,
                              controller: _priceController,
                              keyboardType: TextInputType.number,
                              onChanged: (_) {
                                if (_missingFields.contains('price')) {
                                  setState(() => _missingFields.remove('price'));
                                }
                              },
                              style: const TextStyle(fontSize: 13.5),
                              decoration: InputDecoration(
                                isDense: true,
                                contentPadding: const EdgeInsets.symmetric(
                                  horizontal: 10,
                                  vertical: 10,
                                ),
                                hintText: '285000',
                                enabledBorder: _missingFields.contains('price')
                                    ? OutlineInputBorder(
                                        borderRadius: BorderRadius.circular(12),
                                        borderSide: const BorderSide(
                                          color: AppColors.accentRed,
                                          width: 1.5,
                                        ),
                                      )
                                    : null,
                              ),
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 8),
                  Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              'Phone / فون',
                              style: TextStyle(
                                fontSize: 12,
                                fontWeight: FontWeight.w600,
                                color: onSurface,
                              ),
                            ),
                            const SizedBox(height: 4),
                            TextField(
                              key: _phoneKey,
                              controller: _phoneController,
                              keyboardType: TextInputType.phone,
                              onChanged: (_) {
                                if (_missingFields.contains('phone')) {
                                  setState(() => _missingFields.remove('phone'));
                                }
                              },
                              style: const TextStyle(fontSize: 13.5),
                              decoration: InputDecoration(
                                isDense: true,
                                contentPadding: const EdgeInsets.symmetric(
                                  horizontal: 10,
                                  vertical: 10,
                                ),
                                hintText: '0300-5551234',
                                enabledBorder: _missingFields.contains('phone')
                                    ? OutlineInputBorder(
                                        borderRadius: BorderRadius.circular(12),
                                        borderSide: const BorderSide(
                                          color: AppColors.accentRed,
                                          width: 1.5,
                                        ),
                                      )
                                    : null,
                              ),
                            ),
                          ],
                        ),
                      ),
                      if (!_sameWhatsApp) ...[
                        const SizedBox(width: 8),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                'WhatsApp number',
                                style: TextStyle(
                                  fontSize: 12,
                                  fontWeight: FontWeight.w600,
                                  color: onSurface,
                                ),
                              ),
                              const SizedBox(height: 4),
                              TextField(
                                key: _whatsappKey,
                                controller: _whatsappController,
                                keyboardType: TextInputType.phone,
                                onChanged: (_) {
                                  if (_missingFields.contains('whatsapp')) {
                                    setState(
                                      () => _missingFields.remove('whatsapp'),
                                    );
                                  }
                                },
                                style: const TextStyle(fontSize: 13.5),
                                decoration: InputDecoration(
                                  isDense: true,
                                  contentPadding: const EdgeInsets.symmetric(
                                    horizontal: 10,
                                    vertical: 10,
                                  ),
                                  hintText: '03XX-XXXXXXX',
                                  enabledBorder:
                                      _missingFields.contains('whatsapp')
                                          ? OutlineInputBorder(
                                              borderRadius:
                                                  BorderRadius.circular(12),
                                              borderSide: const BorderSide(
                                                color: AppColors.accentRed,
                                                width: 1.5,
                                              ),
                                            )
                                          : null,
                                ),
                              ),
                            ],
                          ),
                        ),
                      ],
                    ],
                  ),
                  const SizedBox(height: 4),
                  InkWell(
                    onTap: () =>
                        setState(() => _sameWhatsApp = !_sameWhatsApp),
                    borderRadius: BorderRadius.circular(8),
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
                              'WhatsApp same as phone / واٹس ایپ یہی ہے',
                              style: TextStyle(
                                fontSize: 11.5,
                                color: onSurface,
                              ),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                  const SizedBox(height: 6),
                  _buildAutoLocationSection(onSurface),
                  const SizedBox(height: 6),
                  Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              'District / ضلع',
                              style: TextStyle(
                                fontSize: 12,
                                fontWeight: FontWeight.w600,
                                color: onSurface,
                              ),
                            ),
                            const SizedBox(height: 4),
                            InkWell(
                              onTap: _openDistrictPickerSheet,
                              borderRadius: BorderRadius.circular(10),
                              child: InputDecorator(
                                decoration: const InputDecoration(
                                  isDense: true,
                                  contentPadding: EdgeInsets.symmetric(
                                    horizontal: 10,
                                    vertical: 9,
                                  ),
                                  suffixIcon: Icon(
                                    Icons.search,
                                    color: AppColors.primaryGreen,
                                    size: 18,
                                  ),
                                ),
                                child: Text(
                                  '$_district, $_province',
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                  style: const TextStyle(fontSize: 13),
                                ),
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
                              'Area / علاقہ',
                              style: TextStyle(
                                fontSize: 12,
                                fontWeight: FontWeight.w600,
                                color: onSurface,
                              ),
                            ),
                            const SizedBox(height: 4),
                            InkWell(
                              onTap: () {
                                setState(() => _showAreaSuggestions = false);
                                _openAreaPickerSheet(areaSuggestions);
                              },
                              borderRadius: BorderRadius.circular(10),
                              child: InputDecorator(
                                decoration: const InputDecoration(
                                  isDense: true,
                                  contentPadding: EdgeInsets.symmetric(
                                    horizontal: 10,
                                    vertical: 9,
                                  ),
                                  suffixIcon: Icon(
                                    Icons.search,
                                    color: AppColors.primaryGreen,
                                    size: 18,
                                  ),
                                ),
                                child: Text(
                                  _areaController.text.trim().isEmpty
                                      ? 'Select area'
                                      : _areaController.text.trim(),
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                  style: const TextStyle(fontSize: 13),
                                ),
                              ),
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                  if (_showAreaSuggestions) ...[
                    Builder(
                      builder: (context) {
                        final matches =
                            _matchingLocations(_areaController.text);
                        if (matches.isEmpty) return const SizedBox.shrink();
                        return Container(
                          margin: const EdgeInsets.only(top: 4),
                          constraints: const BoxConstraints(maxHeight: 165),
                          decoration: BoxDecoration(
                            color: Theme.of(context).cardColor,
                            borderRadius: BorderRadius.circular(10),
                            border: Border.all(
                              color: Theme.of(context).dividerColor,
                            ),
                          ),
                          child: ListView.separated(
                            shrinkWrap: true,
                            itemCount: matches.length,
                            separatorBuilder: (_, _) => Divider(
                              height: 1,
                              color: Theme.of(context)
                                  .dividerColor
                                  .withValues(alpha: 0.4),
                            ),
                            itemBuilder: (context, idx) {
                              final loc = matches[idx];
                              return InkWell(
                                onTap: () {
                                  setState(() {
                                    _province = loc.province;
                                    _district = loc.district;
                                    _areaController.text = loc.name;
                                    _latitude = loc.latitude;
                                    _longitude = loc.longitude;
                                    _showAreaSuggestions = false;
                                  });
                                },
                                child: Padding(
                                  padding: const EdgeInsets.symmetric(
                                    horizontal: 10,
                                    vertical: 8,
                                  ),
                                  child: Row(
                                    children: [
                                      const Icon(
                                        Icons.location_on_outlined,
                                        size: 15,
                                        color: AppColors.primaryGreen,
                                      ),
                                      const SizedBox(width: 6),
                                      Expanded(
                                        child: Text(
                                          '${loc.name}, ${loc.district} (${loc.province})',
                                          maxLines: 1,
                                          overflow: TextOverflow.ellipsis,
                                          style: TextStyle(
                                            fontSize: 12,
                                            color: onSurface,
                                          ),
                                        ),
                                      ),
                                    ],
                                  ),
                                ),
                              );
                            },
                          ),
                        );
                      },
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
                  Stack(
                    children: [
                      Directionality(
                        textDirection:
                            isUr ? TextDirection.rtl : TextDirection.ltr,
                        child: TextField(
                          key: _descKey,
                          controller: _descriptionController,
                          textAlign: isUr ? TextAlign.right : TextAlign.left,
                          minLines: 4,
                          maxLines: 6,
                          onChanged: (_) => setState(() {
                            _missingFields.remove('desc');
                          }),
                          style: const TextStyle(fontSize: 13),
                          decoration: InputDecoration(
                            isDense: true,
                            contentPadding: const EdgeInsets.symmetric(
                              horizontal: 10,
                              vertical: 10,
                            ),
                            enabledBorder: _missingFields.contains('desc')
                                ? OutlineInputBorder(
                                    borderRadius: BorderRadius.circular(12),
                                    borderSide: const BorderSide(
                                      color: AppColors.accentRed,
                                      width: 1.5,
                                    ),
                                  )
                                : null,
                          ),
                        ),
                      ),
                      if (_descriptionController.text.isEmpty)
                        Positioned.fill(
                          child: IgnorePointer(
                            child: Padding(
                              padding: const EdgeInsets.symmetric(
                                horizontal: 10,
                                vertical: 8,
                              ),
                              child: Row(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Expanded(
                                    child: Text(
                                      catMeta.enHint,
                                      textDirection: TextDirection.ltr,
                                      textAlign: TextAlign.left,
                                      maxLines: 5,
                                      overflow: TextOverflow.ellipsis,
                                      style: TextStyle(
                                        fontSize: 11.5,
                                        color: onSurfaceVariant.withValues(
                                          alpha: 0.7,
                                        ),
                                      ),
                                    ),
                                  ),
                                  const SizedBox(width: 8),
                                  Expanded(
                                    child: Text(
                                      catMeta.urHint,
                                      textDirection: TextDirection.rtl,
                                      textAlign: TextAlign.right,
                                      maxLines: 5,
                                      overflow: TextOverflow.ellipsis,
                                      style: TextStyle(
                                        fontSize: 11.5,
                                        color: onSurfaceVariant.withValues(
                                          alpha: 0.7,
                                        ),
                                      ),
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          ),
                        ),
                    ],
                  ),
                  const SizedBox(height: 8),
                  OutlinedButton.icon(
                    onPressed: () =>
                        setState(() => _showAddMore = !_showAddMore),
                    icon: Icon(
                      _showAddMore
                          ? Icons.expand_less
                          : Icons.add_circle_outline,
                      size: 18,
                    ),
                    label: Text(
                      _showAddMore ? 'Hide Details' : 'Add More (Optional)',
                    ),
                  ),
                  if (_showAddMore) ...[
                    const SizedBox(height: 8),
                    Container(
                      padding: const EdgeInsets.all(12),
                      decoration: BoxDecoration(
                        color: Theme.of(context).cardColor,
                        borderRadius: BorderRadius.circular(10),
                        border: Border.all(
                          color: Theme.of(context).dividerColor,
                        ),
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            'Title / عنوان (Optional)',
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
                              textAlign:
                                  isUr ? TextAlign.right : TextAlign.left,
                              style: const TextStyle(fontSize: 13.5),
                              decoration: InputDecoration(
                                isDense: true,
                                contentPadding: const EdgeInsets.symmetric(
                                  horizontal: 12,
                                  vertical: 10,
                                ),
                                hintText: _titleHintForCategory(),
                                hintStyle: TextStyle(
                                  fontSize: 12.5,
                                  color:
                                      onSurfaceVariant.withValues(alpha: 0.72),
                                ),
                              ),
                            ),
                          ),
                          ..._buildCategorySpecificFields(),
                          const Divider(height: 18),
                          Container(
                            padding: const EdgeInsets.symmetric(
                              horizontal: 12,
                              vertical: 8,
                            ),
                            decoration: BoxDecoration(
                              color: _chatOnly
                                  ? AppColors.primaryGreen
                                      .withValues(alpha: 0.08)
                                  : Theme.of(context).cardColor,
                              borderRadius: BorderRadius.circular(10),
                              border: Border.all(
                                color: _chatOnly
                                    ? AppColors.primaryGreen
                                    : Theme.of(context).dividerColor,
                              ),
                            ),
                            child: Material(
                              color: Colors.transparent,
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  SwitchListTile.adaptive(
                                    dense: true,
                                    contentPadding: EdgeInsets.zero,
                                    activeThumbColor: AppColors.white,
                                    activeTrackColor: AppColors.primaryGreen,
                                    inactiveThumbColor: AppColors.charcoal,
                                    inactiveTrackColor: Colors.grey.shade300,
                                    value: _chatOnly,
                                    onChanged: (v) => setState(() {
                                      _chatOnly = v;
                                      _hidePhone = v;
                                    }),
                                    title: Text(
                                      'Chat Only / Do Not Show My Number (${_chatOnly ? 'ON' : 'OFF'})',
                                      style: TextStyle(
                                        fontSize: 13,
                                        fontWeight: FontWeight.w700,
                                        color: onSurface,
                                      ),
                                    ),
                                  ),
                                  Padding(
                                    padding: const EdgeInsets.only(bottom: 4),
                                    child: Text(
                                      'When turned ON, your phone and WhatsApp numbers are hidden from the public and buyers can only contact you via In-App Chat.',
                                      style: TextStyle(
                                        fontSize: 11.5,
                                        height: 1.35,
                                        color: onSurfaceVariant,
                                      ),
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ],
                  const SizedBox(height: 8),
                  Align(
                    alignment: Alignment.centerLeft,
                    child: TextButton.icon(
                      onPressed: () => showPaymentHelpGuideDialog(context),
                      style: TextButton.styleFrom(
                        padding: const EdgeInsets.symmetric(
                          horizontal: 6,
                          vertical: 4,
                        ),
                        minimumSize: Size.zero,
                        tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                      ),
                      icon: const Icon(
                        Icons.play_circle_outline_rounded,
                        size: 18,
                      ),
                      label: const Text(
                        'Help Video & Payment Guide',
                        style: TextStyle(
                          fontSize: 12.5,
                          fontWeight: FontWeight.w600,
                        ),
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
