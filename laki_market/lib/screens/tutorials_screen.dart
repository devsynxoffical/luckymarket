import 'package:flutter/material.dart';

import '../theme/app_colors.dart';
import '../widgets/video_player_box.dart';

class TutorialTopic {
  const TutorialTopic({
    required this.title,
    required this.subtitle,
    required this.icon,
    required this.steps,
    this.videoUrl,
  });

  final String title;
  final String subtitle;
  final IconData icon;
  final List<String> steps;
  final String? videoUrl;
}

/// Tutorial & How-To screen covering posting, payments, verification, and shops.
class TutorialsScreen extends StatelessWidget {
  const TutorialsScreen({super.key});

  static const List<TutorialTopic> topics = [
    TutorialTopic(
      title: '1. How to Create a Post',
      subtitle: 'Add photos/video, pick category, location & publish.',
      icon: Icons.add_box_outlined,
      steps: [
        'Tap the Create Post (+) button in the bottom bar.',
        'Add clear product photos (logo watermark is applied automatically) or a video up to 5 minutes.',
        'Select Category and Subcategory, then choose District and Area.',
        'Enter Price, Phone/WhatsApp, Description, and optional details in Add More.',
        'Tap Publish to post your ad.',
      ],
    ),
    TutorialTopic(
      title: '2. How to Make a Payment',
      subtitle: 'Pay PKR 50 for extra ads or PKR 300 for Shop subscription.',
      icon: Icons.payments_outlined,
      steps: [
        'Your first 5 approved ads are free. From the 6th ad onwards, PKR 50 applies (or unlimited with an active Shop).',
        'Send the fee via EasyPaisa (03452652908) or Raast ID (03082652908) — Account Name: Guldar Shah.',
        'Take a screenshot of the transaction receipt and note the Transaction Reference ID.',
        'Upload the receipt in the Payment screen and wait for Admin approval.',
      ],
    ),
    TutorialTopic(
      title: '3. How to Verify an Account',
      subtitle: 'Get the blue verification tick on your Profile or Shop.',
      icon: Icons.verified_outlined,
      steps: [
        'Open Profile -> Get Verified (or My Shop -> Get Verified).',
        'Capture live camera photos of your CNIC Front, CNIC Back, and a clear Selfie.',
        'Submit for Admin review. Your documents remain in private secure storage.',
        'Once approved, your blue verification badge appears automatically.',
      ],
    ),
    TutorialTopic(
      title: '4. How to Create a Shop',
      subtitle: 'Open your verified storefront for PKR 300 / 30 days.',
      icon: Icons.storefront_outlined,
      steps: [
        'Go to Profile -> Create Your Shop.',
        'Enter Shop Name, Category, City, Contact Number, Logo, and Cover photo.',
        'Pay PKR 300 for 30 days via EasyPaisa/Raast and upload your payment receipt.',
        'After Admin approval, add unlimited shop products in Manage Products.',
      ],
    ),
  ];

  @override
  Widget build(BuildContext context) {
    final onSurfaceVariant = Theme.of(context).colorScheme.onSurfaceVariant;
    return Scaffold(
      appBar: AppBar(title: const Text('App Tutorials & Guides')),
      body: ListView.separated(
        padding: const EdgeInsets.all(16),
        itemCount: topics.length,
        separatorBuilder: (_, _) => const SizedBox(height: 12),
        itemBuilder: (context, index) {
          final topic = topics[index];
          return Card(
            child: ExpansionTile(
              leading: CircleAvatar(
                backgroundColor: AppColors.primaryGreen.withValues(alpha: 0.12),
                child: Icon(topic.icon, color: AppColors.primaryGreen, size: 20),
              ),
              title: Text(
                topic.title,
                style: const TextStyle(
                  fontSize: 14.5,
                  fontWeight: FontWeight.w700,
                ),
              ),
              subtitle: Text(
                topic.subtitle,
                style: TextStyle(fontSize: 12, color: onSurfaceVariant),
              ),
              childrenPadding: const EdgeInsets.fromLTRB(16, 0, 16, 16),
              children: [
                if (topic.videoUrl != null && topic.videoUrl!.isNotEmpty) ...[
                  LakkiVideoPlayerBox(path: topic.videoUrl!, aspectRatio: 16 / 9),
                  const SizedBox(height: 10),
                ] else ...[
                  Container(
                    width: double.infinity,
                    padding: const EdgeInsets.all(10),
                    margin: const EdgeInsets.only(bottom: 10),
                    decoration: BoxDecoration(
                      color: AppColors.softGreyGreen.withValues(alpha: 0.6),
                      borderRadius: BorderRadius.circular(10),
                    ),
                    child: const Row(
                      children: [
                        Icon(
                          Icons.ondemand_video_outlined,
                          size: 18,
                          color: AppColors.primaryGreen,
                        ),
                        SizedBox(width: 8),
                        Expanded(
                          child: Text(
                            'Video clip pending upload from Laki Market team. Follow the step-by-step guide below:',
                            style: TextStyle(fontSize: 11.5),
                          ),
                        ),
                      ],
                    ),
                  ),
                ],
                ...List.generate(
                  topic.steps.length,
                  (i) => Padding(
                    padding: const EdgeInsets.only(bottom: 6),
                    child: Row(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          '${i + 1}. ',
                          style: const TextStyle(
                            fontWeight: FontWeight.w700,
                            color: AppColors.primaryGreen,
                          ),
                        ),
                        Expanded(
                          child: Text(
                            topic.steps[i],
                            style: const TextStyle(fontSize: 12.5, height: 1.35),
                          ),
                        ),
                      ],
                    ),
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
