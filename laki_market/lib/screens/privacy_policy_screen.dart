import 'package:flutter/material.dart';

import '../l10n/app_localizations.dart';
import '../theme/app_colors.dart';
import 'help_support_screen.dart';

/// Dedicated scrollable Privacy Policy screen localized in English & Urdu.
class PrivacyPolicyScreen extends StatelessWidget {
  const PrivacyPolicyScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final isUrdu = l10n.isUrdu;

    final sections = isUrdu
        ? const [
            (
              '1. اکاؤنٹ اور رابطے کی معلومات',
              'لکی مارکیٹ آپ کا نام، ای میل پتہ اور فون نمبر صرف اکاؤنٹ بنانے، اشتہارات شائع کرنے اور خریداروں یا فروخت کنندگان سے رابطہ ممکن بنانے کے لیے استعمال کرتی ہے۔ آپ کا پاس ورڈ کبھی سادہ متن (plain text) میں محفوظ نہیں کیا جاتا۔',
            ),
            (
              '2. لوکیشن اور جی پی ایس اجازت',
              'جی پی ایس لوکیشن کی اجازت اختیاری ہے۔ اگر آپ اجازت دیں تو ایپ آپ کے قریبی علاقے، ضلع اور صوبے کے اشتہارات کو ترجیح دیتی ہے۔ اجازت نہ دینے پر بھی آپ دستی طور پر لوکیشن منتخب کر کے یا آل پاکستان موڈ میں ایپ استعمال کر سکتے ہیں۔',
            ),
            (
              '3. تصاویر اور کیمرہ/گیلری تک رسائی',
              'کیمرہ اور گیلری کی اجازت صرف اس وقت استعمال ہوتی ہے جب آپ اشتہار بناتے وقت مصنوعات کی تصاویر شامل کرتے ہیں۔',
            ),
            (
              '4. چیٹ اور حفاظتی رپورٹس',
              'صارفین کے درمیان پیغامات، بلاک کیے گئے صارفین کی فہرست اور فراڈ یا نامناسب مواد کی رپورٹس محفوظ طریقے سے محفوظ کی جاتی ہیں تاکہ کمیونٹی کو محفوظ رکھا جا سکے۔',
            ),
            (
              '5. ڈیٹا کی حفاظت اور شیئرنگ',
              'ہم آپ کا ذاتی ڈیٹا کسی تیسرے فریق کو فروخت نہیں کرتے۔ رابطہ کی تفصیلات صرف لاگ ان صارفین کو اشتہارات پر کال یا واٹس ایپ کے لیے دکھائی جاتی ہیں۔',
            ),
            (
              '6. آپ کے حقوق',
              'آپ کسی بھی وقت اپنی پروفائل اپ ڈیٹ کر سکتے ہیں، اپنے اشتہارات میں ترمیم یا انہیں حذف کر سکتے ہیں، بلاک صارفین کو ان بلاک کر سکتے ہیں اور لاگ آؤٹ کر کے سیشن ختم کر سکتے ہیں۔',
            ),
          ]
        : const [
            (
              '1. Account & Contact Information',
              'Lakki Market collects your name, email address, and phone number solely to create your account, publish classified listings, and enable buyer-seller communication. Plain-text passwords are never stored on the device.',
            ),
            (
              '2. Location & GPS Permissions',
              'Location permission is optional. When granted, Lakki Market uses your approximate area within Pakistan to prioritize nearby listings. If denied, you can manually select any province, district, or area or browse All Pakistan.',
            ),
            (
              '3. Product Photos, Camera & Gallery Access',
              'Camera and photo gallery permissions are requested only when you choose to capture or attach product photos for your listings.',
            ),
            (
              '4. Chat Messages & Moderation Reports',
              'In-app chat messages, your blocked users list, and user safety reports (including reporter ID, reported user ID, reason, and timestamp) are stored to keep the marketplace safe and prevent unwanted contact.',
            ),
            (
              '5. Data Storage & Third-Party Sharing',
              'We do not sell your personal information. Seller phone numbers are protected behind sign-in and are used only when you initiate a Call or WhatsApp message via your device.',
            ),
            (
              '6. Your Rights & Controls',
              'You can update your profile, edit or delete your listings, mark items as sold, unblock users from Settings, change language/theme preferences, or log out at any time.',
            ),
          ];

    return Scaffold(
      appBar: AppBar(title: Text(l10n.t('privacy_policy'))),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Container(
            padding: const EdgeInsets.all(14),
            decoration: BoxDecoration(
              color: AppColors.primaryGreen.withValues(alpha: 0.1),
              borderRadius: BorderRadius.circular(14),
            ),
            child: Text(
              l10n.t('privacy_last_updated'),
              style: const TextStyle(
                fontWeight: FontWeight.w700,
                color: AppColors.primaryGreen,
              ),
            ),
          ),
          const SizedBox(height: 16),
          ...sections.map(
            (s) => Padding(
              padding: const EdgeInsets.only(bottom: 14),
              child: Container(
                padding: const EdgeInsets.all(14),
                decoration: BoxDecoration(
                  color: Theme.of(context).cardColor,
                  borderRadius: BorderRadius.circular(14),
                  border: Border.all(
                    color: AppColors.charcoal.withValues(alpha: 0.12),
                  ),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      s.$1,
                      style: const TextStyle(
                        fontSize: 15,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                    const SizedBox(height: 6),
                    Text(
                      s.$2,
                      style: TextStyle(
                        fontSize: 13.5,
                        height: 1.5,
                        color: Theme.of(context)
                            .colorScheme
                            .onSurface
                            .withValues(alpha: 0.85),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
          const SizedBox(height: 8),
          ElevatedButton.icon(
            onPressed: () {
              Navigator.of(context).push(
                MaterialPageRoute<void>(
                  builder: (_) => const HelpSupportScreen(),
                ),
              );
            },
            icon: const Icon(Icons.support_agent_outlined),
            label: Text(l10n.t('privacy_contact_btn')),
          ),
        ],
      ),
    );
  }
}
