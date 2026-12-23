import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:image_picker/image_picker.dart';
import 'package:url_launcher/url_launcher.dart';

import '../config/owner_config.dart';
import '../models/shop_models.dart';
import '../state/app_state.dart';
import '../theme/app_colors.dart';
import '../widgets/video_player_box.dart';

String _formatDateMs(int? ms) {
  if (ms == null || ms <= 0) return '—';
  final dt = DateTime.fromMillisecondsSinceEpoch(ms);
  const months = [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'May',
    'Jun',
    'Jul',
    'Aug',
    'Sep',
    'Oct',
    'Nov',
    'Dec',
  ];
  return '${dt.day.toString().padLeft(2, '0')} ${months[dt.month - 1]} ${dt.year}';
}

String _subStatusLabel(ShopSubscriptionStatus status) {
  return switch (status) {
    ShopSubscriptionStatus.pending => 'Pending Approval',
    ShopSubscriptionStatus.active => 'Active',
    ShopSubscriptionStatus.expired => 'Expired',
    ShopSubscriptionStatus.suspended => 'Temporarily Suspended',
    ShopSubscriptionStatus.rejected => 'Rejected',
  };
}

Color _subStatusColor(ShopSubscriptionStatus status) {
  return switch (status) {
    ShopSubscriptionStatus.active => AppColors.primaryGreen,
    ShopSubscriptionStatus.pending => AppColors.mutedAmber,
    ShopSubscriptionStatus.expired ||
    ShopSubscriptionStatus.suspended ||
    ShopSubscriptionStatus.rejected =>
      AppColors.accentRed,
  };
}

/// Shared payment instructions card for PKR 300 shop subscription / renewal
/// or PKR 50 paid advertisement.
class PaymentInstructionsCard extends StatelessWidget {
  const PaymentInstructionsCard({
    super.key,
    required this.title,
    required this.amountPkr,
    required this.adminWhatsapp,
    this.referenceId,
    this.onOpenWhatsApp,
  });

  final String title;
  final int amountPkr;
  final String adminWhatsapp;
  final String? referenceId;
  final VoidCallback? onOpenWhatsApp;

  @override
  Widget build(BuildContext context) {
    final onSurfaceVariant = Theme.of(context).colorScheme.onSurfaceVariant;
    final dividerColor = Theme.of(context).dividerColor;
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: AppColors.primaryGreen.withValues(alpha: 0.06),
        borderRadius: BorderRadius.circular(12),
        border: Border.all(
          color: AppColors.primaryGreen.withValues(alpha: 0.28),
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              const Icon(
                Icons.payments_outlined,
                color: AppColors.primaryGreen,
                size: 20,
              ),
              const SizedBox(width: 8),
              Expanded(
                child: Text(
                  title,
                  style: const TextStyle(
                    fontSize: 15,
                    fontWeight: FontWeight.w700,
                  ),
                ),
              ),
              Container(
                padding:
                    const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                decoration: BoxDecoration(
                  color: AppColors.primaryGreen,
                  borderRadius: BorderRadius.circular(999),
                ),
                child: Text(
                  'PKR $amountPkr',
                  style: const TextStyle(
                    color: Colors.white,
                    fontWeight: FontWeight.w700,
                    fontSize: 12,
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 10),
          if (referenceId != null) ...[
            Container(
              width: double.infinity,
              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
              decoration: BoxDecoration(
                color: Theme.of(context).cardColor,
                borderRadius: BorderRadius.circular(8),
                border: Border.all(color: dividerColor),
              ),
              child: Text(
                'Reference ID: $referenceId',
                style: const TextStyle(
                  fontWeight: FontWeight.w700,
                  fontSize: 13,
                ),
              ),
            ),
            const SizedBox(height: 8),
          ],
          Container(
            width: double.infinity,
            padding: const EdgeInsets.all(10),
            margin: const EdgeInsets.only(bottom: 8),
            decoration: BoxDecoration(
              color: Theme.of(context).cardColor,
              borderRadius: BorderRadius.circular(8),
              border: Border.all(color: dividerColor),
            ),
            child: Builder(
              builder: (context) {
                final cfg = AppScope.of(context).ownerConfig;
                return Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'Account Name: ${cfg.paymentAccountName ?? OwnerConfig.defaultConfig.paymentAccountName ?? 'Guldar Shah'}',
                      style: const TextStyle(
                        fontWeight: FontWeight.w700,
                        fontSize: 12.5,
                      ),
                    ),
                    const SizedBox(height: 4),
                    _CopyablePaymentRow(
                      label: 'EasyPaisa Account',
                      value: cfg.easyPaisaNumber ??
                          OwnerConfig.defaultConfig.easyPaisaNumber ??
                          '03452652908',
                    ),
                    const SizedBox(height: 4),
                    _CopyablePaymentRow(
                      label: 'Raast ID',
                      value: cfg.raastId ??
                          OwnerConfig.defaultConfig.raastId ??
                          '03082652908',
                    ),
                    if (adminWhatsapp.trim().isNotEmpty) ...[
                      const SizedBox(height: 4),
                      _CopyablePaymentRow(
                        label: 'WhatsApp',
                        value: adminWhatsapp.trim(),
                        onValueTap: onOpenWhatsApp ??
                            () => AppScope.of(context)
                                .contactService
                                .openWhatsApp(adminWhatsapp.trim()),
                      ),
                    ],
                  ],
                );
              },
            ),
          ),
          Text(
            '1. Send PKR $amountPkr to the EasyPaisa / Raast account above.\n'
            '2. Upload your payment receipt below.\n'
            '3. Your request stays Pending until verified by Admin ($adminWhatsapp).',
            style: TextStyle(
              fontSize: 12.5,
              color: onSurfaceVariant,
              height: 1.4,
            ),
          ),
          if (onOpenWhatsApp != null || adminWhatsapp.trim().isNotEmpty) ...[
            const SizedBox(height: 10),
            OutlinedButton.icon(
              onPressed: onOpenWhatsApp ??
                  () => AppScope.of(context)
                      .contactService
                      .openWhatsApp(adminWhatsapp.trim()),
              icon: const Icon(Icons.chat_outlined, size: 18),
              label: Text('WhatsApp Admin ($adminWhatsapp)'),
            ),
          ],
        ],
      ),
    );
  }
}

class ShopSubscriptionDetailsScreen extends StatelessWidget {
  const ShopSubscriptionDetailsScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final state = AppScope.of(context);
    final shop = state.myShop;
    if (shop == null) {
      return Scaffold(
        appBar: AppBar(title: const Text('Shop Subscription')),
        body: const Center(child: Text('No shop found for this account.')),
      );
    }

    final statusColor = _subStatusColor(shop.subscriptionStatus);
    final hasPendingRenewal = shop.subscriptionHistory.any(
      (s) => s.isRenewal && s.status == ShopSubscriptionStatus.pending,
    );

    return Scaffold(
      appBar: AppBar(title: const Text('Shop Subscription')),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Container(
            padding: const EdgeInsets.all(16),
            decoration: BoxDecoration(
              color: Theme.of(context).cardColor,
              borderRadius: BorderRadius.circular(12),
              border: Border.all(color: Theme.of(context).dividerColor),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Expanded(
                      child: Text(
                        shop.name,
                        style: const TextStyle(
                          fontSize: 17,
                          fontWeight: FontWeight.w700,
                        ),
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
                        _subStatusLabel(shop.subscriptionStatus),
                        style: TextStyle(
                          color: statusColor,
                          fontWeight: FontWeight.w700,
                          fontSize: 12,
                        ),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 12),
                _DetailRow(
                  label: 'Plan Fee',
                  value: 'PKR ${AppState.shopSubscriptionFeePkr} / 30 Days',
                ),
                _DetailRow(
                  label: 'Product Ads',
                  value: shop.isSubscriptionActive
                      ? 'Unlimited (Active)'
                      : 'Inactive until approved',
                ),
                _DetailRow(
                  label: 'Started On',
                  value: _formatDateMs(shop.subscriptionStartedAtMs),
                ),
                _DetailRow(
                  label: 'Expires On',
                  value: _formatDateMs(shop.subscriptionExpiresAtMs),
                ),
                _DetailRow(
                  label: 'Days Remaining',
                  value: shop.isSubscriptionActive
                      ? '${shop.daysRemaining} day(s)'
                      : '0 days',
                ),
                if (shop.isTemporarilyDeactivated) ...[
                  const SizedBox(height: 8),
                  Container(
                    width: double.infinity,
                    padding: const EdgeInsets.all(10),
                    decoration: BoxDecoration(
                      color: AppColors.accentRed.withValues(alpha: 0.08),
                      borderRadius: BorderRadius.circular(8),
                    ),
                    child: const Text(
                      'Your shop is temporarily hidden because the subscription expired. All your shop & product data is preserved. Renew to restore visibility.',
                      style: TextStyle(
                        color: AppColors.accentRed,
                        fontSize: 12.5,
                        fontWeight: FontWeight.w500,
                      ),
                    ),
                  ),
                ],
                if (hasPendingRenewal) ...[
                  const SizedBox(height: 8),
                  Container(
                    width: double.infinity,
                    padding: const EdgeInsets.all(10),
                    decoration: BoxDecoration(
                      color: AppColors.mutedAmber.withValues(alpha: 0.12),
                      borderRadius: BorderRadius.circular(8),
                    ),
                    child: const Text(
                      'A renewal receipt is currently pending admin verification.',
                      style: TextStyle(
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
          ElevatedButton.icon(
            onPressed: hasPendingRenewal
                ? null
                : () {
                    Navigator.of(context).push(
                      MaterialPageRoute<void>(
                        builder: (_) => const RenewShopSubscriptionScreen(),
                      ),
                    );
                  },
            icon: const Icon(Icons.autorenew),
            label: Text(
              hasPendingRenewal
                  ? 'Renewal Pending Approval'
                  : 'Renew Subscription (PKR 300)',
            ),
          ),
          const SizedBox(height: 10),
          OutlinedButton.icon(
            onPressed: () {
              Navigator.of(context).push(
                MaterialPageRoute<void>(
                  builder: (_) => const ShopSubscriptionHistoryScreen(),
                ),
              );
            },
            icon: const Icon(Icons.history),
            label: const Text('Subscription History'),
          ),
        ],
      ),
    );
  }
}

class RenewShopSubscriptionScreen extends StatefulWidget {
  const RenewShopSubscriptionScreen({super.key});

  @override
  State<RenewShopSubscriptionScreen> createState() =>
      _RenewShopSubscriptionScreenState();
}

class _RenewShopSubscriptionScreenState
    extends State<RenewShopSubscriptionScreen> {
  final _formKey = GlobalKey<FormState>();
  final _picker = ImagePicker();
  final _txIdCtrl = TextEditingController();
  String? _receiptPath;
  bool _submitting = false;

  @override
  void dispose() {
    _txIdCtrl.dispose();
    super.dispose();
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

  Future<void> _openWhatsApp(String number, String shopName) async {
    final digits = number.replaceAll(RegExp(r'[^0-9]'), '');
    final msg = Uri.encodeComponent(
      'Assalam-o-Alaikum, I want to renew my Laki Market shop "$shopName" for PKR 300 (30 days).',
    );
    final uri = Uri.parse('https://wa.me/$digits?text=$msg');
    await launchUrl(uri, mode: LaunchMode.externalApplication);
  }

  void _submit() {
    if (!(_formKey.currentState?.validate() ?? false)) return;
    final txId = _txIdCtrl.text.trim();
    final receipt = (_receiptPath ?? '').trim();
    if (txId.isEmpty && receipt.isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text(
            'Please enter a Transaction ID or upload your payment screenshot.',
          ),
        ),
      );
      return;
    }
    if (txId.isNotEmpty && txId.length < 3 && receipt.isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text(
            'Please enter a valid Transaction ID (at least 3 characters) or upload a screenshot.',
          ),
        ),
      );
      return;
    }

    final state = AppScope.of(context);
    final shop = state.myShop;
    if (shop == null) return;

    setState(() => _submitting = true);
    final res = state.renewShopSubscription(
      shopId: shop.id,
      referenceCode: txId,
      receiptPath: receipt,
    );
    setState(() => _submitting = false);

    if (!res.success) {
      final msg = switch (res.errorKey) {
        'duplicate_receipt' =>
          'Duplicate reference or receipt. Please submit a unique payment.',
        'renewal_already_pending' =>
          'A renewal request is already pending admin verification.',
        _ => 'Unable to submit renewal receipt.',
      };
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(msg)));
      return;
    }

    ScaffoldMessenger.of(context).showSnackBar(
      const SnackBar(
        content: Text('Renewal receipt submitted and pending admin approval.'),
      ),
    );
    Navigator.of(context).pop();
  }

  @override
  Widget build(BuildContext context) {
    final state = AppScope.of(context);
    final shop = state.myShop;

    return Scaffold(
      appBar: AppBar(title: const Text('Renew Shop Subscription')),
      body: Form(
        key: _formKey,
        child: ListView(
          padding: const EdgeInsets.all(16),
          children: [
            PaymentInstructionsCard(
              title: 'Shop Subscription Renewal (30 Days)',
              amountPkr: AppState.shopSubscriptionFeePkr,
              adminWhatsapp: state.ownerConfig.whatsappNumber ?? '',
              onOpenWhatsApp: () => _openWhatsApp(
                state.ownerConfig.whatsappNumber ?? '',
                shop?.name ?? 'My Shop',
              ),
            ),
            const SizedBox(height: 14),
            TextFormField(
              controller: _txIdCtrl,
              decoration: const InputDecoration(
                labelText: 'Transaction ID (Optional)',
                hintText: 'e.g. EP-123456789 or Raast Ref ID',
                helperText: 'Provide Transaction ID or upload screenshot below',
              ),
            ),
            const SizedBox(height: 12),
            OutlinedButton.icon(
              onPressed: _pickReceipt,
              icon: const Icon(Icons.upload_file),
              label: Text(
                _receiptPath == null
                    ? 'Upload Payment Screenshot (Optional)'
                    : 'Screenshot Selected (Change)',
              ),
            ),
            if (_receiptPath != null) ...[
              const SizedBox(height: 6),
              Text(
                _receiptPath!,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: TextStyle(
                  fontSize: 12,
                  color: Theme.of(context).colorScheme.onSurfaceVariant,
                ),
              ),
            ],
            const SizedBox(height: 20),
            ElevatedButton(
              onPressed: _submitting ? null : _submit,
              child: Text(
                _submitting ? 'Submitting...' : 'Submit Renewal Receipt',
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class ShopSubscriptionHistoryScreen extends StatelessWidget {
  const ShopSubscriptionHistoryScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final state = AppScope.of(context);
    final history = state.myShop?.subscriptionHistory ?? const [];

    return Scaffold(
      appBar: AppBar(title: const Text('Subscription History')),
      body: history.isEmpty
          ? const Center(child: Text('No subscription records yet.'))
          : ListView.separated(
              padding: const EdgeInsets.all(16),
              itemCount: history.length,
              separatorBuilder: (_, _) => const SizedBox(height: 10),
              itemBuilder: (context, index) {
                final rec = history[index];
                final color = _subStatusColor(rec.status);
                return Container(
                  padding: const EdgeInsets.all(14),
                  decoration: BoxDecoration(
                    color: Theme.of(context).cardColor,
                    borderRadius: BorderRadius.circular(10),
                    border: Border.all(color: Theme.of(context).dividerColor),
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          Expanded(
                            child: Text(
                              rec.isRenewal
                                  ? '30-Day Renewal'
                                  : 'Initial Shop Subscription',
                              style: const TextStyle(
                                fontWeight: FontWeight.w700,
                                fontSize: 14,
                              ),
                            ),
                          ),
                          Text(
                            _subStatusLabel(rec.status),
                            style: TextStyle(
                              color: color,
                              fontWeight: FontWeight.w700,
                              fontSize: 12,
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 6),
                      Text(
                        'Amount: PKR ${rec.amountPkr} • Ref: ${rec.referenceCode}',
                        style: TextStyle(
                          fontSize: 12.5,
                          color: Theme.of(context).colorScheme.onSurfaceVariant,
                        ),
                      ),
                      const SizedBox(height: 4),
                      Text(
                        'Submitted: ${_formatDateMs(rec.createdAtMs)} • Expires: ${_formatDateMs(rec.expiresAtMs)}',
                        style: TextStyle(
                          fontSize: 12,
                          color: Theme.of(context).colorScheme.onSurfaceVariant,
                        ),
                      ),
                    ],
                  ),
                );
              },
            ),
    );
  }
}

class AdPaymentScreen extends StatefulWidget {
  const AdPaymentScreen({super.key, required this.listingId});

  final String listingId;

  @override
  State<AdPaymentScreen> createState() => _AdPaymentScreenState();
}

class _AdPaymentScreenState extends State<AdPaymentScreen> {
  final _formKey = GlobalKey<FormState>();
  final _picker = ImagePicker();
  final _txIdCtrl = TextEditingController();
  String? _receiptPath;
  bool _submitting = false;

  @override
  void dispose() {
    _txIdCtrl.dispose();
    super.dispose();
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
    final txId = _txIdCtrl.text.trim();
    final receipt = (_receiptPath ?? '').trim();
    if (txId.isEmpty && receipt.isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text(
            'Please enter a Transaction ID or upload your payment screenshot.',
          ),
        ),
      );
      return;
    }
    if (txId.isNotEmpty && txId.length < 3 && receipt.isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text(
            'Please enter a valid Transaction ID (at least 3 characters) or upload a screenshot.',
          ),
        ),
      );
      return;
    }

    final state = AppScope.of(context);
    setState(() => _submitting = true);
    final res = state.submitAdPaymentReceipt(
      listingId: widget.listingId,
      referenceCode: txId,
      receiptPath: receipt,
    );
    setState(() => _submitting = false);

    if (!res.success) {
      final msg = switch (res.errorKey) {
        'duplicate_receipt' =>
          'Duplicate reference or receipt. Please use a unique payment.',
        'payment_already_pending' =>
          'Payment receipt already submitted and pending approval.',
        _ => 'Unable to submit payment receipt.',
      };
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(msg)));
      return;
    }

    ScaffoldMessenger.of(context).showSnackBar(
      const SnackBar(
        content: Text(
          'Payment receipt submitted. Your ad will publish after admin approval.',
        ),
      ),
    );
    Navigator.of(context).pop(true);
  }

  @override
  Widget build(BuildContext context) {
    final state = AppScope.of(context);
    final listing = state.byId(widget.listingId);
    if (listing == null) {
      return Scaffold(
        appBar: AppBar(title: const Text('Ad Payment')),
        body: const Center(child: Text('Advertisement not found.')),
      );
    }
    final refId = state.adReferenceIdFor(listing);

    return Scaffold(
      appBar: AppBar(title: const Text('Paid Advertisement (PKR 50)')),
      body: Form(
        key: _formKey,
        child: ListView(
          padding: const EdgeInsets.all(16),
          children: [
            PaymentInstructionsCard(
              title: 'Free Quota Used (5/5) — Pay Per Ad',
              amountPkr: AppState.paidAdFeePkr,
              adminWhatsapp: state.ownerConfig.whatsappNumber ?? '',
              referenceId: refId,
              onOpenWhatsApp: () async {
                final uri = Uri.parse(state.buildAdPaymentWhatsAppUrl(listing));
                await launchUrl(uri, mode: LaunchMode.externalApplication);
              },
            ),
            const SizedBox(height: 16),
            Text(
              'Advertisement: ${listing.title}',
              style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 15),
            ),
            const SizedBox(height: 12),
            const _PaymentHelpGuideCard(),
            const SizedBox(height: 14),
            TextFormField(
              controller: _txIdCtrl,
              decoration: const InputDecoration(
                labelText: 'Transaction ID (Optional)',
                hintText: 'e.g. EP-123456789 or Raast Ref ID',
                helperText: 'Provide Transaction ID or upload screenshot below',
              ),
            ),
            const SizedBox(height: 12),
            OutlinedButton.icon(
              onPressed: _pickReceipt,
              icon: const Icon(Icons.upload_file),
              label: Text(
                _receiptPath == null
                    ? 'Upload Payment Screenshot (Optional)'
                    : 'Screenshot Selected (Change)',
              ),
            ),
            if (_receiptPath != null) ...[
              const SizedBox(height: 6),
              Text(
                _receiptPath!,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: TextStyle(
                  fontSize: 12,
                  color: Theme.of(context).colorScheme.onSurfaceVariant,
                ),
              ),
            ],
            const SizedBox(height: 20),
            ElevatedButton(
              onPressed: _submitting ? null : _submit,
              child: Text(
                _submitting ? 'Submitting...' : 'Submit Payment Receipt',
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class PaymentHistoryScreen extends StatelessWidget {
  const PaymentHistoryScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final state = AppScope.of(context);
    final payments = state.myPaymentHistory;

    return Scaffold(
      appBar: AppBar(title: const Text('Payment History')),
      body: payments.isEmpty
          ? const Center(child: Text('No payment transactions yet.'))
          : ListView.separated(
              padding: const EdgeInsets.all(16),
              itemCount: payments.length,
              separatorBuilder: (_, _) => const SizedBox(height: 10),
              itemBuilder: (context, index) {
                final tx = payments[index];
                final color = switch (tx.status) {
                  PaymentVerificationStatus.verified => AppColors.primaryGreen,
                  PaymentVerificationStatus.pending => AppColors.mutedAmber,
                  PaymentVerificationStatus.rejected => AppColors.accentRed,
                };
                final purposeLabel = switch (tx.purpose) {
                  PaymentPurposeType.shopApplication => 'Shop Subscription',
                  PaymentPurposeType.shopRenewal => 'Shop Renewal',
                  PaymentPurposeType.paidAd => 'Paid Advertisement',
                };
                return Container(
                  padding: const EdgeInsets.all(14),
                  decoration: BoxDecoration(
                    color: Theme.of(context).cardColor,
                    borderRadius: BorderRadius.circular(10),
                    border: Border.all(color: Theme.of(context).dividerColor),
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          Expanded(
                            child: Text(
                              '$purposeLabel • PKR ${tx.amountPkr}',
                              style: const TextStyle(
                                fontWeight: FontWeight.w700,
                                fontSize: 14,
                              ),
                            ),
                          ),
                          Text(
                            tx.status.name.toUpperCase(),
                            style: TextStyle(
                              color: color,
                              fontWeight: FontWeight.w700,
                              fontSize: 12,
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 6),
                      Text(
                        '${tx.targetTitle} • Ref: ${tx.referenceCode}',
                        style: TextStyle(
                          fontSize: 12.5,
                          color: Theme.of(context).colorScheme.onSurfaceVariant,
                        ),
                      ),
                      const SizedBox(height: 4),
                      Text(
                        'Date: ${_formatDateMs(tx.createdAtMs)}',
                        style: TextStyle(
                          fontSize: 12,
                          color: Theme.of(context).colorScheme.onSurfaceVariant,
                        ),
                      ),
                    ],
                  ),
                );
              },
            ),
    );
  }
}

class _DetailRow extends StatelessWidget {
  const _DetailRow({required this.label, required this.value});

  final String label;
  final String value;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 4),
      child: Row(
        children: [
          Text(
            label,
            style: TextStyle(
              color: Theme.of(context).colorScheme.onSurfaceVariant,
              fontSize: 13,
            ),
          ),
          const Spacer(),
          Text(
            value,
            style: const TextStyle(
              fontWeight: FontWeight.w600,
              fontSize: 13,
            ),
          ),
        ],
      ),
    );
  }
}

class _CopyablePaymentRow extends StatelessWidget {
  const _CopyablePaymentRow({
    required this.label,
    required this.value,
    this.onValueTap,
  });

  final String label;
  final String value;
  final VoidCallback? onValueTap;

  @override
  Widget build(BuildContext context) {
    return Row(
      children: [
        Expanded(
          child: onValueTap != null
              ? InkWell(
                  onTap: onValueTap,
                  borderRadius: BorderRadius.circular(4),
                  child: Padding(
                    padding: const EdgeInsets.symmetric(vertical: 2),
                    child: RichText(
                      text: TextSpan(
                        style: DefaultTextStyle.of(context)
                            .style
                            .copyWith(fontSize: 12.5),
                        children: [
                          TextSpan(text: '$label: '),
                          TextSpan(
                            text: value,
                            style: const TextStyle(
                              color: AppColors.primaryGreen,
                              fontWeight: FontWeight.w700,
                              decoration: TextDecoration.underline,
                              decorationColor: AppColors.primaryGreen,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                )
              : SelectableText(
                  '$label: $value',
                  style: const TextStyle(fontSize: 12.5),
                ),
        ),
        InkWell(
          borderRadius: BorderRadius.circular(6),
          onTap: () async {
            await Clipboard.setData(ClipboardData(text: value));
            if (!context.mounted) return;
            ScaffoldMessenger.of(context).showSnackBar(
              SnackBar(
                content: Text('$label copied: $value'),
                backgroundColor: AppColors.primaryGreen,
                duration: const Duration(seconds: 2),
              ),
            );
          },
          child: const Padding(
            padding: EdgeInsets.symmetric(horizontal: 6, vertical: 2),
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                Icon(
                  Icons.copy_rounded,
                  size: 14,
                  color: AppColors.primaryGreen,
                ),
                SizedBox(width: 3),
                Text(
                  'Copy',
                  style: TextStyle(
                    fontSize: 11.5,
                    fontWeight: FontWeight.w700,
                    color: AppColors.primaryGreen,
                  ),
                ),
              ],
            ),
          ),
        ),
      ],
    );
  }
}

class _PaymentHelpGuideCard extends StatefulWidget {
  const _PaymentHelpGuideCard();

  @override
  State<_PaymentHelpGuideCard> createState() => _PaymentHelpGuideCardState();
}

class _PaymentHelpGuideCardState extends State<_PaymentHelpGuideCard> {
  bool _expanded = false;

  /// Optional genuine Help Video URL or local asset path.
  static const String? helpVideoSource = null;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Container(
      decoration: BoxDecoration(
        color: theme.cardColor,
        borderRadius: BorderRadius.circular(10),
        border: Border.all(
          color: AppColors.primaryGreen.withValues(alpha: 0.35),
        ),
      ),
      child: Column(
        children: [
          ListTile(
            dense: true,
            leading: const Icon(
              Icons.play_circle_fill_rounded,
              color: AppColors.primaryGreen,
              size: 28,
            ),
            title: const Text(
              'Help Video & Payment Guide',
              style: TextStyle(fontWeight: FontWeight.w700, fontSize: 13.5),
            ),
            subtitle: const Text(
              'How to create a post, enter Transaction ID, upload screenshot & verify payment',
              style: TextStyle(fontSize: 11.5),
            ),
            trailing: Icon(
              _expanded ? Icons.expand_less : Icons.expand_more,
            ),
            onTap: () => setState(() => _expanded = !_expanded),
          ),
          if (_expanded)
            Padding(
              padding: const EdgeInsets.fromLTRB(14, 0, 14, 14),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Divider(height: 12),
                  if (helpVideoSource != null && helpVideoSource!.isNotEmpty) ...[
                    LakkiVideoPlayerBox(
                      path: helpVideoSource!,
                      aspectRatio: 16 / 9,
                    ),
                    const SizedBox(height: 10),
                  ] else ...[
                    Container(
                      padding: const EdgeInsets.all(10),
                      decoration: BoxDecoration(
                        color: AppColors.primaryGreen.withValues(alpha: 0.08),
                        borderRadius: BorderRadius.circular(8),
                      ),
                      child: const Row(
                        children: [
                          Icon(
                            Icons.videocam_outlined,
                            color: AppColors.primaryGreen,
                            size: 20,
                          ),
                          SizedBox(width: 8),
                          Expanded(
                            child: Text(
                              'Video walkthrough will appear here once the official Help Video is uploaded.',
                              style: TextStyle(fontSize: 11.5, height: 1.35),
                            ),
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(height: 10),
                  ],
                  const Text(
                    '1. Create your post with photos/video, category, location, price & description.',
                    style: TextStyle(fontSize: 12, height: 1.4),
                  ),
                  const SizedBox(height: 6),
                  const Text(
                    '2. Send PKR 50 via EasyPaisa (03452652908) or Raast ID (03082652908) — Account Name: Guldar Shah.',
                    style: TextStyle(fontSize: 12, height: 1.4),
                  ),
                  const SizedBox(height: 6),
                  const Text(
                    '3. Enter your Transaction ID (Optional) from the SMS/receipt or tap Upload Payment Screenshot (Optional).',
                    style: TextStyle(fontSize: 12, height: 1.4),
                  ),
                  const SizedBox(height: 6),
                  const Text(
                    '4. Submit payment details — your post moves to Funding / Payment Verification until approved.',
                    style: TextStyle(fontSize: 12, height: 1.4),
                  ),
                ],
              ),
            ),
        ],
      ),
    );
  }
}

void showPaymentHelpGuideDialog(BuildContext context) {
  showDialog<void>(
    context: context,
    builder: (ctx) => AlertDialog(
      title: const Text(
        'Help Video & Payment Guide',
        style: TextStyle(fontSize: 16, fontWeight: FontWeight.w700),
      ),
      content: const SingleChildScrollView(
        child: _PaymentHelpGuideCard(),
      ),
      actions: [
        TextButton(
          onPressed: () => Navigator.of(ctx).pop(),
          child: const Text('Close'),
        ),
      ],
    ),
  );
}
