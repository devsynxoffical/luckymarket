import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';
import 'package:url_launcher/url_launcher.dart';

import '../l10n/app_localizations.dart';
import '../models/shop_models.dart';
import '../state/app_state.dart';
import '../theme/app_colors.dart';
import '../widgets/main_widgets.dart';
import 'manage_shop_screen.dart';
import 'shop_subscription_screens.dart';

/// Simple form to create or edit a seller's shop.
class CreateEditShopScreen extends StatefulWidget {
  const CreateEditShopScreen({super.key, this.existingShop});

  final ShopModel? existingShop;

  @override
  State<CreateEditShopScreen> createState() => _CreateEditShopScreenState();
}

class _CreateEditShopScreenState extends State<CreateEditShopScreen> {
  final _formKey = GlobalKey<FormState>();
  final _picker = ImagePicker();

  late final TextEditingController _nameCtrl;
  late final TextEditingController _descCtrl;
  late final TextEditingController _cityCtrl;
  late final TextEditingController _addressCtrl;
  late final TextEditingController _phoneCtrl;
  final _paymentRefCtrl = TextEditingController();

  late String _category;
  String _logoPath = '';
  String _coverPath = '';
  String _receiptPath = '';
  bool _submitting = false;

  bool get _isEdit => widget.existingShop != null;

  @override
  void initState() {
    super.initState();
    final shop = widget.existingShop;
    _nameCtrl = TextEditingController(text: shop?.name ?? '');
    _descCtrl = TextEditingController(text: shop?.description ?? '');
    _cityCtrl = TextEditingController(text: shop?.city ?? '');
    _addressCtrl = TextEditingController(text: shop?.address ?? '');
    _phoneCtrl = TextEditingController(text: shop?.contactNumber ?? '');
    _category = shop?.category ?? ShopCategories.selectable.first;
    _logoPath = shop?.logoImage ?? '';
    _coverPath = shop?.coverImage ?? '';
  }

  @override
  void dispose() {
    _nameCtrl.dispose();
    _descCtrl.dispose();
    _cityCtrl.dispose();
    _addressCtrl.dispose();
    _phoneCtrl.dispose();
    _paymentRefCtrl.dispose();
    super.dispose();
  }

  Future<void> _pickImage({required bool isCover}) async {
    try {
      final file = await _picker.pickImage(
        source: ImageSource.gallery,
        maxWidth: isCover ? 1440 : 800,
        imageQuality: 82,
      );
      if (file == null || !mounted) return;
      setState(() {
        if (isCover) {
          _coverPath = file.path;
        } else {
          _logoPath = file.path;
        }
      });
    } catch (_) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Unable to pick image right now.')),
      );
    }
  }

  Future<void> _pickReceipt() async {
    final file = await _picker.pickImage(
      source: ImageSource.gallery,
      imageQuality: 85,
      maxWidth: 1280,
    );
    if (file != null && mounted) {
      setState(() => _receiptPath = file.path);
    }
  }

  void _submit() {
    if (!(_formKey.currentState?.validate() ?? false)) return;
    if (!_isEdit && _receiptPath.trim().isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Please upload your PKR 300 payment receipt.'),
        ),
      );
      return;
    }
    setState(() => _submitting = true);

    final state = AppScope.of(context);
    final res = _isEdit
        ? state.updateShop(
            shopId: widget.existingShop!.id,
            name: _nameCtrl.text,
            category: _category,
            city: _cityCtrl.text,
            address: _addressCtrl.text,
            description: _descCtrl.text,
            contactNumber: _phoneCtrl.text,
            logoImage: _logoPath,
            coverImage: _coverPath,
          )
        : state.createShop(
            name: _nameCtrl.text,
            category: _category,
            city: _cityCtrl.text,
            address: _addressCtrl.text,
            description: _descCtrl.text,
            contactNumber: _phoneCtrl.text,
            logoImage: _logoPath,
            coverImage: _coverPath,
            paymentReferenceCode: _paymentRefCtrl.text,
            paymentReceiptPath: _receiptPath,
          );

    if (!mounted) return;
    setState(() => _submitting = false);

    if (!res.success) {
      final msg = switch (res.errorKey) {
        'already_has_shop' => 'You can create one shop per account.',
        'duplicate_receipt' =>
          'Duplicate payment reference or receipt. Please use a unique payment.',
        _ => 'Please check your shop details.',
      };
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(msg)));
      return;
    }

    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text(
          _isEdit
              ? 'Shop updated.'
              : 'Shop submitted for admin approval.',
        ),
      ),
    );

    if (_isEdit) {
      Navigator.of(context).pop();
    } else {
      Navigator.of(context).pushReplacement(
        MaterialPageRoute<void>(builder: (_) => const ManageShopScreen()),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final onSurfaceVariant = Theme.of(context).colorScheme.onSurfaceVariant;
    final dividerColor = Theme.of(context).dividerColor;

    return Scaffold(
      appBar: AppBar(
        title: Text(
          _isEdit ? l10n.t('edit_shop') : l10n.t('create_your_shop'),
        ),
      ),
      body: Form(
        key: _formKey,
        child: ListView(
          padding: const EdgeInsets.fromLTRB(16, 14, 16, 28),
          children: [
            Row(
              children: [
                _ImagePickBox(
                  label: 'Shop Logo',
                  imagePath: _logoPath,
                  width: 92,
                  height: 92,
                  dividerColor: dividerColor,
                  onTap: () => _pickImage(isCover: false),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: _ImagePickBox(
                    label: 'Cover Image',
                    imagePath: _coverPath,
                    width: double.infinity,
                    height: 92,
                    dividerColor: dividerColor,
                    onTap: () => _pickImage(isCover: true),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 16),
            TextFormField(
              controller: _nameCtrl,
              decoration: const InputDecoration(
                labelText: 'Shop Name *',
                hintText: 'e.g. Khan Electronics',
              ),
              validator: (v) {
                if (v == null || v.trim().length < 3) {
                  return 'Enter a valid shop name (min 3 characters).';
                }
                return null;
              },
            ),
            const SizedBox(height: 12),
            DropdownButtonFormField<String>(
              initialValue: _category,
              decoration: const InputDecoration(labelText: 'Category *'),
              items: ShopCategories.selectable
                  .map((c) => DropdownMenuItem(value: c, child: Text(c)))
                  .toList(),
              onChanged: (v) {
                if (v != null) setState(() => _category = v);
              },
            ),
            const SizedBox(height: 12),
            TextFormField(
              controller: _cityCtrl,
              decoration: const InputDecoration(
                labelText: 'City *',
                hintText: 'e.g. Lakki Marwat, Lahore',
              ),
              validator: (v) {
                if (v == null || v.trim().isEmpty) {
                  return 'City is required.';
                }
                return null;
              },
            ),
            const SizedBox(height: 12),
            TextFormField(
              controller: _addressCtrl,
              decoration: const InputDecoration(
                labelText: 'Address (optional)',
                hintText: 'Market or street address',
              ),
            ),
            const SizedBox(height: 12),
            TextFormField(
              controller: _phoneCtrl,
              keyboardType: TextInputType.phone,
              decoration: const InputDecoration(
                labelText: 'Contact Number *',
                hintText: '03XX-XXXXXXX',
              ),
              validator: (v) {
                final digits = (v ?? '').replaceAll(RegExp(r'[^0-9]'), '');
                if (digits.length < 10) {
                  return 'Enter a valid contact number.';
                }
                return null;
              },
            ),
            const SizedBox(height: 12),
            TextFormField(
              controller: _descCtrl,
              maxLines: 3,
              maxLength: 220,
              decoration: const InputDecoration(
                labelText: 'Short Description *',
                hintText: 'What does your shop sell?',
              ),
              validator: (v) {
                if (v == null || v.trim().length < 8) {
                  return 'Enter a short description (min 8 characters).';
                }
                return null;
              },
            ),
            if (!_isEdit) ...[
              const SizedBox(height: 12),
              PaymentInstructionsCard(
                title: 'Shop Subscription (30 Days • Unlimited Ads)',
                amountPkr: AppState.shopSubscriptionFeePkr,
                adminWhatsapp:
                    AppScope.of(context).ownerConfig.whatsappNumber ?? '',
                onOpenWhatsApp: () async {
                  final num = (AppScope.of(context)
                              .ownerConfig
                              .whatsappNumber ??
                          '')
                      .replaceAll(RegExp(r'[^0-9]'), '');
                  final msg = Uri.encodeComponent(
                    'Assalam-o-Alaikum, I am applying for a Laki Market Shop (${_nameCtrl.text.trim()}) and paying PKR 300.',
                  );
                  await launchUrl(
                    Uri.parse('https://wa.me/$num?text=$msg'),
                    mode: LaunchMode.externalApplication,
                  );
                },
              ),
              const SizedBox(height: 12),
              TextFormField(
                controller: _paymentRefCtrl,
                decoration: const InputDecoration(
                  labelText: 'Payment Reference / TID *',
                  hintText: 'e.g. TXN-300912',
                ),
                validator: (v) {
                  if (_isEdit) return null;
                  if (v == null || v.trim().length < 3) {
                    return 'Enter your payment transaction reference.';
                  }
                  return null;
                },
              ),
              const SizedBox(height: 10),
              OutlinedButton.icon(
                onPressed: _pickReceipt,
                icon: const Icon(Icons.upload_file),
                label: Text(
                  _receiptPath.isEmpty
                      ? 'Upload PKR 300 Payment Receipt *'
                      : 'Receipt Selected (Change)',
                ),
              ),
              if (_receiptPath.isNotEmpty) ...[
                const SizedBox(height: 4),
                Text(
                  _receiptPath,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(fontSize: 12, color: onSurfaceVariant),
                ),
              ],
              const SizedBox(height: 6),
              Text(
                'Your shop stays Pending until Admin verifies your PKR 300 receipt.',
                style: TextStyle(fontSize: 12, color: onSurfaceVariant),
              ),
            ],
            const SizedBox(height: 18),
            ElevatedButton(
              onPressed: _submitting ? null : _submit,
              child: Text(
                _isEdit ? 'Save Changes' : 'Submit Shop Application',
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _ImagePickBox extends StatelessWidget {
  const _ImagePickBox({
    required this.label,
    required this.imagePath,
    required this.width,
    required this.height,
    required this.dividerColor,
    required this.onTap,
  });

  final String label;
  final String imagePath;
  final double width;
  final double height;
  final Color dividerColor;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final onSurfaceVariant = Theme.of(context).colorScheme.onSurfaceVariant;
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(14),
      child: Container(
        width: width,
        height: height,
        decoration: BoxDecoration(
          color: Theme.of(context).cardColor,
          borderRadius: BorderRadius.circular(14),
          border: Border.all(color: dividerColor),
        ),
        clipBehavior: Clip.antiAlias,
        child: imagePath.isNotEmpty
            ? LakkiListingImage(path: imagePath, fit: BoxFit.cover)
            : Column(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  const Icon(
                    Icons.add_photo_alternate_outlined,
                    size: 22,
                    color: AppColors.primaryGreen,
                  ),
                  const SizedBox(height: 4),
                  Text(
                    label,
                    style: TextStyle(fontSize: 11.5, color: onSurfaceVariant),
                  ),
                ],
              ),
      ),
    );
  }
}
