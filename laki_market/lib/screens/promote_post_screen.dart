import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';

import '../models/marketplace_models.dart';
import '../state/app_state.dart';
import '../theme/app_colors.dart';
import 'shop_subscription_screens.dart';

class PromotePostScreen extends StatefulWidget {
  const PromotePostScreen({super.key, required this.listing});

  final ListingItem listing;

  @override
  State<PromotePostScreen> createState() => _PromotePostScreenState();
}

class _PromotePostScreenState extends State<PromotePostScreen> {
  String _selectedPkgId = 'promo_7d';
  final _txIdCtrl = TextEditingController();
  String? _receiptPath;
  bool _submitting = false;

  @override
  void dispose() {
    _txIdCtrl.dispose();
    super.dispose();
  }

  Future<void> _pickReceipt() async {
    try {
      final picked = await ImagePicker().pickImage(
        source: ImageSource.gallery,
        imageQuality: 85,
      );
      if (picked != null && mounted) {
        setState(() => _receiptPath = picked.path);
      }
    } catch (_) {}
  }

  Future<void> _submit(AppState state) async {
    final txId = _txIdCtrl.text.trim();
    final receipt = (_receiptPath ?? '').trim();
    if (txId.isEmpty && receipt.isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text(
            'Please enter a Transaction ID or upload your payment screenshot.',
          ),
          backgroundColor: AppColors.accentRed,
        ),
      );
      return;
    }
    setState(() => _submitting = true);
    final res = await state.submitListingPromotion(
      listingId: widget.listing.id,
      packageId: _selectedPkgId,
      referenceCode: txId,
      proofPath: receipt,
    );
    if (!mounted) return;
    setState(() => _submitting = false);
    if (!res.success) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(res.errorKey ?? 'Could not submit promotion.'),
          backgroundColor: AppColors.accentRed,
        ),
      );
      return;
    }
    ScaffoldMessenger.of(context).showSnackBar(
      const SnackBar(
        content: Text(
          'Promotion payment submitted! Featured badge activates after Admin approval.',
        ),
        backgroundColor: AppColors.primaryGreen,
      ),
    );
    Navigator.of(context).pop();
  }

  @override
  Widget build(BuildContext context) {
    final state = AppScope.of(context);
    final packages = state.promotionPackages;
    final selectedPkg = packages.firstWhere(
      (p) => p.id == _selectedPkgId,
      orElse: () => packages.first,
    );

    return Scaffold(
      appBar: AppBar(title: const Text('Promote Post')),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Text(
            widget.listing.title,
            style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w700),
          ),
          const SizedBox(height: 12),
          const Text(
            'Choose Promotion Package',
            style: TextStyle(fontSize: 14, fontWeight: FontWeight.w700),
          ),
          const SizedBox(height: 8),
          ...packages.map((pkg) {
            final selected = pkg.id == selectedPkg.id;
            return Card(
              margin: const EdgeInsets.only(bottom: 8),
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(12),
                side: BorderSide(
                  color: selected
                      ? AppColors.primaryGreen
                      : Theme.of(context).dividerColor,
                  width: selected ? 1.6 : 1,
                ),
              ),
              child: ListTile(
                onTap: () => setState(() => _selectedPkgId = pkg.id),
                leading: Icon(
                  selected
                      ? Icons.radio_button_checked
                      : Icons.radio_button_off,
                  color: AppColors.primaryGreen,
                ),
                title: Text(
                  pkg.name,
                  style: const TextStyle(fontWeight: FontWeight.w700),
                ),
                subtitle: Text('${pkg.durationDays} Days Featured Boost'),
                trailing: Text(
                  'PKR ${pkg.pricePkr}',
                  style: const TextStyle(
                    fontWeight: FontWeight.w800,
                    color: AppColors.primaryGreen,
                  ),
                ),
              ),
            );
          }),
          const SizedBox(height: 12),
          PaymentInstructionsCard(
            title: '${selectedPkg.name} — PKR ${selectedPkg.pricePkr}',
            amountPkr: selectedPkg.pricePkr,
            adminWhatsapp: state.ownerConfig.whatsappNumber ?? '',
            referenceId: 'PROMO-${widget.listing.id.toUpperCase()}',
          ),
          const SizedBox(height: 12),
          TextFormField(
            controller: _txIdCtrl,
            decoration: const InputDecoration(
              labelText: 'Transaction ID (Optional)',
              hintText: 'e.g. EP-123456789 or Raast Ref ID',
              helperText: 'Enter Transaction ID or upload screenshot below',
            ),
          ),
          const SizedBox(height: 10),
          OutlinedButton.icon(
            onPressed: _pickReceipt,
            icon: const Icon(Icons.receipt_long_outlined),
            label: Text(
              _receiptPath == null
                  ? 'Upload Payment Screenshot (Optional)'
                  : 'Screenshot Selected (Change)',
            ),
          ),
          const SizedBox(height: 16),
          ElevatedButton(
            onPressed: _submitting ? null : () => _submit(state),
            child: _submitting
                ? const SizedBox(
                    width: 18,
                    height: 18,
                    child: CircularProgressIndicator(
                      strokeWidth: 2,
                      color: Colors.white,
                    ),
                  )
                : Text('Submit PKR ${selectedPkg.pricePkr} Promotion'),
          ),
        ],
      ),
    );
  }
}
