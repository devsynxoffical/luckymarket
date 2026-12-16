import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:share_plus/share_plus.dart';

import '../state/app_state.dart';
import '../theme/app_colors.dart';

class ReferralScreen extends StatefulWidget {
  const ReferralScreen({super.key});

  @override
  State<ReferralScreen> createState() => _ReferralScreenState();
}

class _ReferralScreenState extends State<ReferralScreen> {
  final _codeController = TextEditingController();
  bool _submitting = false;

  @override
  void dispose() {
    _codeController.dispose();
    super.dispose();
  }

  Future<void> _applyCode(AppState state) async {
    final code = _codeController.text.trim();
    if (code.isEmpty) return;
    setState(() => _submitting = true);
    final res = await state.applyReferralCode(code);
    if (!mounted) return;
    setState(() => _submitting = false);
    ScaffoldMessenger.of(context)
      ..clearSnackBars()
      ..showSnackBar(
        SnackBar(
          content: Text(
            res.success
                ? (res.errorKey ?? 'Referral code applied!')
                : (res.errorKey ?? 'Could not apply referral code.'),
          ),
          backgroundColor:
              res.success ? AppColors.primaryGreen : AppColors.accentRed,
        ),
      );
    if (res.success) {
      _codeController.clear();
    }
  }

  @override
  Widget build(BuildContext context) {
    final state = AppScope.of(context);
    final onSurface = Theme.of(context).colorScheme.onSurface;
    final onSurfaceVariant = Theme.of(context).colorScheme.onSurfaceVariant;
    final code = state.referralCode;
    final link = state.referralLink;
    final history = state.referralHistory;

    return Scaffold(
      appBar: AppBar(title: const Text('Refer & Earn Free Ads')),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Container(
            padding: const EdgeInsets.all(16),
            decoration: BoxDecoration(
              color: AppColors.primaryGreen.withValues(alpha: 0.08),
              borderRadius: BorderRadius.circular(14),
              border: Border.all(
                color: AppColors.primaryGreen.withValues(alpha: 0.35),
              ),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Row(
                  children: [
                    Icon(
                      Icons.card_giftcard_outlined,
                      color: AppColors.primaryGreen,
                    ),
                    SizedBox(width: 8),
                    Expanded(
                      child: Text(
                        'Invite Friends, Earn +1 Free Ad',
                        style: TextStyle(
                          fontSize: 16,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 6),
                Text(
                  'Share your referral code. You earn +1 bonus free ad after your invited friend completes identity verification.',
                  style: TextStyle(
                    fontSize: 12.5,
                    color: onSurfaceVariant,
                    height: 1.4,
                  ),
                ),
                const SizedBox(height: 14),
                Container(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 14,
                    vertical: 10,
                  ),
                  decoration: BoxDecoration(
                    color: Theme.of(context).cardColor,
                    borderRadius: BorderRadius.circular(10),
                    border: Border.all(color: Theme.of(context).dividerColor),
                  ),
                  child: Row(
                    children: [
                      Expanded(
                        child: Text(
                          code,
                          style: TextStyle(
                            fontSize: 18,
                            fontWeight: FontWeight.w800,
                            letterSpacing: 1.1,
                            color: onSurface,
                          ),
                        ),
                      ),
                      IconButton(
                        tooltip: 'Copy code',
                        icon: const Icon(
                          Icons.copy_outlined,
                          color: AppColors.primaryGreen,
                        ),
                        onPressed: () {
                          Clipboard.setData(ClipboardData(text: code));
                          ScaffoldMessenger.of(context).showSnackBar(
                            const SnackBar(
                              content: Text('Referral code copied!'),
                            ),
                          );
                        },
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: 10),
                Row(
                  children: [
                    Expanded(
                      child: ElevatedButton.icon(
                        onPressed: () => SharePlus.instance.share(
                          ShareParams(
                            text:
                                'Join Laki Market using my referral code $code: $link',
                            subject: 'Join Laki Market',
                          ),
                        ),
                        icon: const Icon(Icons.share_outlined, size: 18),
                        label: const Text('Share Referral Link'),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 10),
                Text(
                  'Bonus Free Ads Earned: ${state.freeAdsBonus}',
                  style: const TextStyle(
                    fontSize: 13,
                    fontWeight: FontWeight.w700,
                    color: AppColors.primaryGreen,
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 16),
          Container(
            padding: const EdgeInsets.all(14),
            decoration: BoxDecoration(
              color: Theme.of(context).cardColor,
              borderRadius: BorderRadius.circular(14),
              border: Border.all(color: Theme.of(context).dividerColor),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Text(
                  'Have a Referral Code?',
                  style: TextStyle(
                    fontSize: 14,
                    fontWeight: FontWeight.w700,
                    color: onSurface,
                  ),
                ),
                const SizedBox(height: 8),
                Row(
                  children: [
                    Expanded(
                      child: TextField(
                        controller: _codeController,
                        textCapitalization: TextCapitalization.characters,
                        decoration: const InputDecoration(
                          hintText: 'Enter code e.g. LKM-123456',
                          isDense: true,
                        ),
                      ),
                    ),
                    const SizedBox(width: 8),
                    ElevatedButton(
                      onPressed: _submitting ? null : () => _applyCode(state),
                      style: ElevatedButton.styleFrom(
                        minimumSize: const Size(84, 42),
                      ),
                      child: const Text('Apply'),
                    ),
                  ],
                ),
              ],
            ),
          ),
          const SizedBox(height: 18),
          Text(
            'Referral History (${history.length})',
            style: TextStyle(
              fontSize: 15,
              fontWeight: FontWeight.w700,
              color: onSurface,
            ),
          ),
          const SizedBox(height: 8),
          if (history.isEmpty)
            Container(
              padding: const EdgeInsets.all(14),
              decoration: BoxDecoration(
                color: Theme.of(context).cardColor,
                borderRadius: BorderRadius.circular(12),
                border: Border.all(color: Theme.of(context).dividerColor),
              ),
              child: Text(
                'No referrals yet. Share your link to earn bonus free posts.',
                style: TextStyle(fontSize: 13, color: onSurfaceVariant),
              ),
            )
          else
            ...history.map(
              (r) => Card(
                margin: const EdgeInsets.only(bottom: 8),
                child: ListTile(
                  leading: Icon(
                    r.rewarded
                        ? Icons.verified_outlined
                        : Icons.hourglass_top_outlined,
                    color: r.rewarded
                        ? AppColors.primaryGreen
                        : AppColors.mutedAmber,
                  ),
                  title: Text(r.referredName),
                  subtitle: Text(
                    r.rewarded
                        ? 'Verified • +1 Free Ad Rewarded'
                        : 'Pending account verification',
                  ),
                ),
              ),
            ),
        ],
      ),
    );
  }
}
