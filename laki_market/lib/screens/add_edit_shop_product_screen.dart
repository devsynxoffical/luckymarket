import 'dart:io';

import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';
import 'package:video_player/video_player.dart';

import '../data/marketplace_categories.dart';
import '../models/marketplace_models.dart';
import '../models/shop_models.dart';
import '../services/backend_service.dart';
import '../services/media_compression_service.dart';
import '../services/watermark_service.dart';
import '../state/app_state.dart';
import '../theme/app_colors.dart';
import '../widgets/main_widgets.dart';
import '../widgets/video_player_box.dart';

/// Dedicated Shop Product Listing form (separate from CreatePostScreen).
class AddEditShopProductScreen extends StatefulWidget {
  const AddEditShopProductScreen({
    super.key,
    required this.shop,
    this.existingProduct,
  });

  final ShopModel shop;
  final ListingItem? existingProduct;

  @override
  State<AddEditShopProductScreen> createState() =>
      _AddEditShopProductScreenState();
}

class _AddEditShopProductScreenState extends State<AddEditShopProductScreen> {
  static List<String> get _categories => ShopCategories.selectable;

  final _formKey = GlobalKey<FormState>();
  final _picker = ImagePicker();

  late final TextEditingController _nameCtrl;
  late final TextEditingController _priceCtrl;
  late final TextEditingController _brandCtrl;
  late final TextEditingController _cityCtrl;
  late final TextEditingController _locationCtrl;
  late final TextEditingController _descCtrl;
  late final TextEditingController _modelCtrl;
  late final TextEditingController _storageCtrl;
  late final TextEditingController _ramCtrl;
  late final TextEditingController _warrantyCtrl;
  late final TextEditingController _sizeCtrl;
  late final TextEditingController _materialCtrl;
  late final TextEditingController _areaCtrl;
  late final TextEditingController _bedroomsCtrl;
  late final TextEditingController _bathroomsCtrl;

  late String _category;
  late String _subcategory;
  late String _condition;
  String _ptaStatus = 'PTA Approved';
  String _furnishing = 'Unfurnished';
  bool _showMore = false;
  late List<String> _images;
  String? _videoPath;
  int? _videoDurationSeconds;
  bool _submitting = false;

  bool get _isEdit => widget.existingProduct != null;

  @override
  void initState() {
    super.initState();
    final item = widget.existingProduct;
    _nameCtrl = TextEditingController(text: item?.title ?? '');
    _priceCtrl = TextEditingController(
      text: item != null ? item.pricePkr.toString() : '',
    );
    _brandCtrl = TextEditingController(text: item?.brand ?? '');
    _cityCtrl = TextEditingController(
      text: item?.district ?? widget.shop.city,
    );
    _locationCtrl = TextEditingController(
      text: item?.area ?? widget.shop.address ?? widget.shop.city,
    );
    _descCtrl = TextEditingController(text: item?.description ?? '');
    _category = (item != null && _categories.contains(item.category))
        ? item.category
        : (_categories.contains(widget.shop.category)
            ? widget.shop.category
            : _categories.first);
    final subs = MarketplaceCategories.subcategoriesFor(_category);
    _subcategory = (item?.subcategory != null && subs.contains(item!.subcategory))
        ? item.subcategory!
        : subs.first;
    _condition = item?.condition ?? 'New';
    _images = List<String>.from(item?.images ?? const []);
    _videoPath = item?.videoUrl;
    _videoDurationSeconds = item?.videoDurationSeconds;
    final attrs = item?.attributes ?? const <String, String>{};
    _modelCtrl = TextEditingController(text: attrs['Model'] ?? '');
    _storageCtrl = TextEditingController(text: attrs['Storage'] ?? '');
    _ramCtrl = TextEditingController(text: attrs['RAM'] ?? '');
    _warrantyCtrl = TextEditingController(text: attrs['Warranty'] ?? '');
    _sizeCtrl = TextEditingController(text: attrs['Size / Weight'] ?? '');
    _materialCtrl = TextEditingController(text: attrs['Material / Type'] ?? '');
    _areaCtrl = TextEditingController(text: attrs['Area'] ?? '');
    _bedroomsCtrl = TextEditingController(text: attrs['Bedrooms'] ?? '');
    _bathroomsCtrl = TextEditingController(text: attrs['Bathrooms'] ?? '');
    if (attrs['PTA Status'] != null && attrs['PTA Status']!.isNotEmpty) {
      _ptaStatus = attrs['PTA Status']!;
    }
    if (attrs['Furnishing'] != null && attrs['Furnishing']!.isNotEmpty) {
      _furnishing = attrs['Furnishing']!;
    }
  }

  @override
  void dispose() {
    _nameCtrl.dispose();
    _priceCtrl.dispose();
    _brandCtrl.dispose();
    _cityCtrl.dispose();
    _locationCtrl.dispose();
    _descCtrl.dispose();
    _modelCtrl.dispose();
    _storageCtrl.dispose();
    _ramCtrl.dispose();
    _warrantyCtrl.dispose();
    _sizeCtrl.dispose();
    _materialCtrl.dispose();
    _areaCtrl.dispose();
    _bedroomsCtrl.dispose();
    _bathroomsCtrl.dispose();
    super.dispose();
  }

  Future<void> _pickImages(ImageSource source) async {
    if (_images.length >= BackendService.maxImagesPerPost) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Maximum 15 images allowed.')),
      );
      return;
    }
    try {
      if (source == ImageSource.gallery) {
        final files = await _picker.pickMultiImage(
          maxWidth: 1440,
          imageQuality: 82,
        );
        if (files.isEmpty || !mounted) return;
        final added = <String>[];
        for (final f in files) {
          if (_images.length + added.length >=
              BackendService.maxImagesPerPost) {
            break;
          }
          if (!_images.contains(f.path)) {
            added.add(await WatermarkService.applyProductWatermark(f.path));
          }
        }
        if (!mounted) return;
        setState(() => _images.addAll(added));
      } else {
        final file = await _picker.pickImage(
          source: ImageSource.camera,
          maxWidth: 1440,
          imageQuality: 82,
        );
        if (file == null || !mounted) return;
        final watermarked =
            await WatermarkService.applyProductWatermark(file.path);
        if (!mounted) return;
        setState(() => _images.add(watermarked));
      }
    } catch (_) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Unable to pick image right now.')),
      );
    }
  }

  Future<void> _pickVideo(ImageSource source) async {
    try {
      final file = await _picker.pickVideo(
        source: source,
        maxDuration: BackendService.maxVideoDuration,
      );
      if (file == null || !mounted) return;
      if (!BackendService.isSupportedVideoPath(file.path)) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text('Unsupported video format. Please select MP4, MOV, or WebM.'),
          ),
        );
        return;
      }
      int? durationSec;
      try {
        final ctrl = VideoPlayerController.file(File(file.path));
        await ctrl.initialize();
        final dur = ctrl.value.duration;
        await ctrl.dispose();
        durationSec = dur.inSeconds;
        if (dur > BackendService.maxVideoDuration) {
          if (!mounted) return;
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(content: Text('Video duration cannot exceed 5 minutes.')),
          );
          return;
        }
      } catch (_) {}
      if (!mounted) return;
      setState(() {
        _videoPath = file.path;
        _videoDurationSeconds = durationSec;
      });
    } catch (_) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Unable to pick video right now.')),
      );
    }
  }

  Future<void> _submit() async {
    if (!(_formKey.currentState?.validate() ?? false)) return;
    final price = int.tryParse(_priceCtrl.text.trim()) ?? 0;
    if (price <= 0) return;

    final attributes = _collectAttributes();
    setState(() => _submitting = true);
    String? finalVideoPath = _videoPath;
    if (finalVideoPath != null &&
        finalVideoPath.isNotEmpty &&
        !finalVideoPath.startsWith('http')) {
      finalVideoPath =
          await MediaCompressionService.compressVideo(finalVideoPath);
    }
    if (!mounted) return;
    final state = AppScope.of(context);
    final res = _isEdit
        ? state.updateShopProduct(
            shopId: widget.shop.id,
            productId: widget.existingProduct!.id,
            title: _nameCtrl.text,
            pricePkr: price,
            category: _category,
            subcategory: _subcategory,
            condition: _condition,
            description: _descCtrl.text,
            city: _cityCtrl.text,
            location: _locationCtrl.text,
            brand: _brandCtrl.text,
            images: _images,
            attributes: attributes,
          )
        : state.createShopProduct(
            shopId: widget.shop.id,
            title: _nameCtrl.text,
            pricePkr: price,
            category: _category,
            subcategory: _subcategory,
            condition: _condition,
            description: _descCtrl.text,
            city: _cityCtrl.text,
            location: _locationCtrl.text,
            brand: _brandCtrl.text,
            images: _images,
            videoUrl: finalVideoPath,
            videoDurationSeconds: _videoDurationSeconds,
            attributes: attributes,
          );

    if (!mounted) return;
    setState(() => _submitting = false);

    if (!res.success) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Could not save shop product.')),
      );
      return;
    }

    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text(
          _isEdit ? 'Shop product updated.' : 'Product added to your shop.',
        ),
      ),
    );
    Navigator.of(context).pop();
  }

  @override
  Widget build(BuildContext context) {
    final dividerColor = Theme.of(context).dividerColor;
    final onSurfaceVariant = Theme.of(context).colorScheme.onSurfaceVariant;

    return Scaffold(
      appBar: AppBar(
        title: Text(_isEdit ? 'Edit Shop Product' : 'Add Shop Product'),
      ),
      body: Form(
        key: _formKey,
        child: ListView(
          padding: const EdgeInsets.fromLTRB(16, 14, 16, 28),
          children: [
            Row(
              children: [
                Expanded(
                  child: OutlinedButton.icon(
                    onPressed: () => _pickImages(ImageSource.gallery),
                    icon: const Icon(Icons.photo_library_outlined, size: 18),
                    label: const Text('Gallery'),
                  ),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: OutlinedButton.icon(
                    onPressed: () => _pickImages(ImageSource.camera),
                    icon: const Icon(Icons.photo_camera_outlined, size: 18),
                    label: const Text('Camera'),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 8),
            Row(
              children: [
                Expanded(
                  child: OutlinedButton.icon(
                    onPressed: () => _pickVideo(ImageSource.gallery),
                    icon: const Icon(Icons.video_library_outlined, size: 18),
                    label: const Text('Product Video'),
                  ),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: OutlinedButton.icon(
                    onPressed: () => _pickVideo(ImageSource.camera),
                    icon: const Icon(Icons.videocam_outlined, size: 18),
                    label: const Text('Record Video'),
                  ),
                ),
              ],
            ),
            if (_videoPath != null) ...[
              const SizedBox(height: 10),
              Stack(
                children: [
                  ClipRRect(
                    borderRadius: BorderRadius.circular(12),
                    child: SizedBox(
                      height: 180,
                      width: double.infinity,
                      child: LakkiVideoPlayerBox(path: _videoPath!),
                    ),
                  ),
                  Positioned(
                    top: 6,
                    right: 6,
                    child: IconButton(
                      onPressed: () => setState(() {
                        _videoPath = null;
                        _videoDurationSeconds = null;
                      }),
                      style: IconButton.styleFrom(
                        backgroundColor: Colors.black54,
                        foregroundColor: Colors.white,
                      ),
                      icon: const Icon(Icons.close, size: 18),
                    ),
                  ),
                ],
              ),
            ],
            if (_images.isNotEmpty) ...[
              const SizedBox(height: 10),
              SizedBox(
                height: 84,
                child: ListView.separated(
                  scrollDirection: Axis.horizontal,
                  itemCount: _images.length,
                  separatorBuilder: (_, _) => const SizedBox(width: 8),
                  itemBuilder: (_, index) {
                    return Stack(
                      children: [
                        Container(
                          width: 84,
                          height: 84,
                          decoration: BoxDecoration(
                            borderRadius: BorderRadius.circular(10),
                            border: Border.all(color: dividerColor),
                          ),
                          clipBehavior: Clip.antiAlias,
                          child: LakkiListingImage(
                            path: _images[index],
                            fit: BoxFit.cover,
                          ),
                        ),
                        Positioned(
                          top: 4,
                          right: 4,
                          child: InkWell(
                            onTap: () =>
                                setState(() => _images.removeAt(index)),
                            child: Container(
                              padding: const EdgeInsets.all(2),
                              decoration: const BoxDecoration(
                                color: Colors.black54,
                                shape: BoxShape.circle,
                              ),
                              child: const Icon(
                                Icons.close,
                                size: 14,
                                color: Colors.white,
                              ),
                            ),
                          ),
                        ),
                      ],
                    );
                  },
                ),
              ),
            ],
            const SizedBox(height: 14),
            TextFormField(
              controller: _nameCtrl,
              decoration: const InputDecoration(
                labelText: 'Product Name *',
                hintText: 'e.g. Samsung Galaxy S23 Ultra',
              ),
              validator: (v) {
                if (v == null || v.trim().length < 2) {
                  return 'Enter a valid product name.';
                }
                return null;
              },
            ),
            const SizedBox(height: 12),
            TextFormField(
              controller: _priceCtrl,
              keyboardType: TextInputType.number,
              decoration: const InputDecoration(
                labelText: 'Price (PKR) *',
                hintText: 'e.g. 45000',
              ),
              validator: (v) {
                final val = int.tryParse((v ?? '').trim());
                if (val == null || val <= 0) {
                  return 'Enter a valid price greater than 0.';
                }
                return null;
              },
            ),
            const SizedBox(height: 12),
            DropdownButtonFormField<String>(
              initialValue: _category,
              decoration: const InputDecoration(labelText: 'Category *'),
              items: _categories
                  .map((c) => DropdownMenuItem(value: c, child: Text(c)))
                  .toList(),
              onChanged: (v) {
                if (v == null) return;
                final subs = MarketplaceCategories.subcategoriesFor(v);
                setState(() {
                  _category = v;
                  _subcategory = subs.first;
                });
              },
            ),
            const SizedBox(height: 12),
            DropdownButtonFormField<String>(
              key: ValueKey('shop_sub_$_category'),
              initialValue: _subcategory,
              decoration: const InputDecoration(labelText: 'Subcategory *'),
              items: MarketplaceCategories.subcategoriesFor(_category)
                  .map((s) => DropdownMenuItem(value: s, child: Text(s)))
                  .toList(),
              onChanged: (v) {
                if (v != null) setState(() => _subcategory = v);
              },
            ),
            const SizedBox(height: 12),
            Text(
              'Condition *',
              style: TextStyle(fontSize: 12.5, color: onSurfaceVariant),
            ),
            const SizedBox(height: 6),
            Row(
              children: ['New', 'Used'].map((cond) {
                final selected = _condition == cond;
                return Padding(
                  padding: const EdgeInsets.only(right: 10),
                  child: ChoiceChip(
                    label: Text(cond),
                    selected: selected,
                    showCheckmark: false,
                    selectedColor: AppColors.primaryGreen,
                    labelStyle: TextStyle(
                      color: selected ? AppColors.white : null,
                      fontWeight: FontWeight.w600,
                    ),
                    onSelected: (_) => setState(() => _condition = cond),
                  ),
                );
              }).toList(),
            ),
            const SizedBox(height: 12),
            TextFormField(
              controller: _brandCtrl,
              decoration: const InputDecoration(
                labelText: 'Brand (optional)',
                hintText: 'e.g. Samsung, Nike, Apple',
              ),
            ),
            const SizedBox(height: 12),
            Row(
              children: [
                Expanded(
                  child: TextFormField(
                    controller: _cityCtrl,
                    decoration: const InputDecoration(
                      labelText: 'City *',
                      hintText: 'e.g. Lakki Marwat',
                    ),
                    validator: (v) =>
                        (v == null || v.trim().isEmpty) ? 'Required' : null,
                  ),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: TextFormField(
                    controller: _locationCtrl,
                    decoration: const InputDecoration(
                      labelText: 'Location / Area *',
                      hintText: 'e.g. Main Bazar',
                    ),
                    validator: (v) =>
                        (v == null || v.trim().isEmpty) ? 'Required' : null,
                  ),
                ),
              ],
            ),
            const SizedBox(height: 12),
            TextFormField(
              controller: _descCtrl,
              maxLines: 3,
              maxLength: 1000,
              decoration: const InputDecoration(
                labelText: 'Description *',
                hintText: 'Describe product specs, warranty, or details...',
              ),
              validator: (v) {
                if (v == null || v.trim().length < 5) {
                  return 'Enter a description (min 5 characters).';
                }
                return null;
              },
            ),
            const SizedBox(height: 12),
            OutlinedButton.icon(
              onPressed: () => setState(() => _showMore = !_showMore),
              icon: Icon(_showMore ? Icons.expand_less : Icons.add),
              label: Text(
                _showMore ? 'Hide Additional Details' : 'Add More (Optional)',
              ),
            ),
            if (_showMore) ..._buildCategoryMoreFields(),
            const SizedBox(height: 16),
            ElevatedButton(
              onPressed: _submitting ? null : _submit,
              child: Text(_isEdit ? 'Save Product' : 'Publish to Shop'),
            ),
          ],
        ),
      ),
    );
  }

  Map<String, String> _collectAttributes() {
    final map = <String, String>{};
    void put(String k, String v) {
      final t = v.trim();
      if (t.isNotEmpty) map[k] = t;
    }

    put('Model', _modelCtrl.text);
    put('Storage', _storageCtrl.text);
    put('RAM', _ramCtrl.text);
    put('Warranty', _warrantyCtrl.text);
    put('Size / Weight', _sizeCtrl.text);
    put('Material / Type', _materialCtrl.text);
    put('Area', _areaCtrl.text);
    put('Bedrooms', _bedroomsCtrl.text);
    put('Bathrooms', _bathroomsCtrl.text);
    if (_category == 'Mobile Phones') {
      map['PTA Status'] = _ptaStatus;
    }
    if (_category == 'Property for Sale' || _category == 'Property for Rent') {
      map['Furnishing'] = _furnishing;
    }
    return map;
  }

  List<Widget> _buildCategoryMoreFields() {
    final cat = _category;
    final fields = <Widget>[const SizedBox(height: 10)];
    if (cat == 'Mobile Phones') {
      fields.addAll([
        TextFormField(
          controller: _modelCtrl,
          decoration: const InputDecoration(labelText: 'Model (Optional)'),
        ),
        const SizedBox(height: 10),
        Row(
          children: [
            Expanded(
              child: TextFormField(
                controller: _storageCtrl,
                decoration: const InputDecoration(labelText: 'Storage (e.g. 128GB)'),
              ),
            ),
            const SizedBox(width: 10),
            Expanded(
              child: TextFormField(
                controller: _ramCtrl,
                decoration: const InputDecoration(labelText: 'RAM (e.g. 8GB)'),
              ),
            ),
          ],
        ),
        const SizedBox(height: 10),
        DropdownButtonFormField<String>(
          initialValue: _ptaStatus,
          decoration: const InputDecoration(labelText: 'PTA Status'),
          items: const ['PTA Approved', 'Non-PTA', 'JV / Factory Unlock']
              .map((v) => DropdownMenuItem(value: v, child: Text(v)))
              .toList(),
          onChanged: (v) {
            if (v != null) setState(() => _ptaStatus = v);
          },
        ),
      ]);
    } else if (cat == 'Electronics' ||
        cat == 'Computers' ||
        cat == 'Home Appliances' ||
        cat == 'Solar & Energy') {
      fields.addAll([
        TextFormField(
          controller: _modelCtrl,
          decoration: const InputDecoration(labelText: 'Model / Capacity'),
        ),
        const SizedBox(height: 10),
        TextFormField(
          controller: _warrantyCtrl,
          decoration: const InputDecoration(labelText: 'Warranty (e.g. 1 Year)'),
        ),
      ]);
    } else if (cat == 'Property for Sale' || cat == 'Property for Rent') {
      fields.addAll([
        TextFormField(
          controller: _areaCtrl,
          decoration: const InputDecoration(labelText: 'Area (e.g. 5 Marla)'),
        ),
        const SizedBox(height: 10),
        Row(
          children: [
            Expanded(
              child: TextFormField(
                controller: _bedroomsCtrl,
                keyboardType: TextInputType.number,
                decoration: const InputDecoration(labelText: 'Bedrooms'),
              ),
            ),
            const SizedBox(width: 10),
            Expanded(
              child: TextFormField(
                controller: _bathroomsCtrl,
                keyboardType: TextInputType.number,
                decoration: const InputDecoration(labelText: 'Bathrooms'),
              ),
            ),
          ],
        ),
        const SizedBox(height: 10),
        DropdownButtonFormField<String>(
          initialValue: _furnishing,
          decoration: const InputDecoration(labelText: 'Furnishing'),
          items: const ['Unfurnished', 'Semi-Furnished', 'Furnished']
              .map((v) => DropdownMenuItem(value: v, child: Text(v)))
              .toList(),
          onChanged: (v) {
            if (v != null) setState(() => _furnishing = v);
          },
        ),
      ]);
    } else {
      fields.addAll([
        TextFormField(
          controller: _sizeCtrl,
          decoration: const InputDecoration(
            labelText: 'Size / Weight / Quantity (Optional)',
          ),
        ),
        const SizedBox(height: 10),
        TextFormField(
          controller: _materialCtrl,
          decoration: const InputDecoration(
            labelText: 'Material / Specifications (Optional)',
          ),
        ),
      ]);
    }
    return fields;
  }
}
