import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';

import '../models/marketplace_models.dart';
import '../models/shop_models.dart';
import '../services/backend_service.dart';
import '../services/watermark_service.dart';
import '../state/app_state.dart';
import '../theme/app_colors.dart';
import '../widgets/main_widgets.dart';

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
  static const List<String> _categories = [
    'Electronics',
    'Mobiles',
    'Fashion',
    'Shoes',
    'Clothing',
    'Furniture',
    'Home',
    'Beauty',
    'Other',
  ];

  final _formKey = GlobalKey<FormState>();
  final _picker = ImagePicker();

  late final TextEditingController _nameCtrl;
  late final TextEditingController _priceCtrl;
  late final TextEditingController _brandCtrl;
  late final TextEditingController _cityCtrl;
  late final TextEditingController _locationCtrl;
  late final TextEditingController _descCtrl;

  late String _category;
  late String _condition;
  late List<String> _images;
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
    _condition = item?.condition ?? 'New';
    _images = List<String>.from(item?.images ?? const []);
  }

  @override
  void dispose() {
    _nameCtrl.dispose();
    _priceCtrl.dispose();
    _brandCtrl.dispose();
    _cityCtrl.dispose();
    _locationCtrl.dispose();
    _descCtrl.dispose();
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

  void _submit() {
    if (!(_formKey.currentState?.validate() ?? false)) return;
    final price = int.tryParse(_priceCtrl.text.trim()) ?? 0;
    if (price <= 0) return;

    setState(() => _submitting = true);
    final state = AppScope.of(context);
    final res = _isEdit
        ? state.updateShopProduct(
            shopId: widget.shop.id,
            productId: widget.existingProduct!.id,
            title: _nameCtrl.text,
            pricePkr: price,
            category: _category,
            condition: _condition,
            description: _descCtrl.text,
            city: _cityCtrl.text,
            location: _locationCtrl.text,
            brand: _brandCtrl.text,
            images: _images,
          )
        : state.createShopProduct(
            shopId: widget.shop.id,
            title: _nameCtrl.text,
            pricePkr: price,
            category: _category,
            condition: _condition,
            description: _descCtrl.text,
            city: _cityCtrl.text,
            location: _locationCtrl.text,
            brand: _brandCtrl.text,
            images: _images,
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
                if (v != null) setState(() => _category = v);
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
}
