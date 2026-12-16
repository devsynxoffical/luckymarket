import 'package:flutter/material.dart';

import '../state/app_state.dart';
import '../theme/app_colors.dart';
import '../widgets/main_widgets.dart';
import 'chat_details_screen.dart';

/// Chat List screen matching the Lakki Market layout and logo palette.
class ChatsScreen extends StatelessWidget {
  const ChatsScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final state = AppScope.of(context);
    final chats = state.chats;

    return SafeArea(
      child: Column(
        children: [
          const LakkiTabHeader(title: 'Chats'),
          Expanded(
            child: chats.isEmpty
                ? const LakkiStateView(
                    icon: Icons.chat_bubble_outline_rounded,
                    title: 'No conversations yet',
                    message:
                        'Tap Chat on any listing to start messaging sellers directly.',
                  )
                : ListView.separated(
                    padding: const EdgeInsets.fromLTRB(12, 10, 12, 90),
                    itemCount: chats.length,
                    separatorBuilder: (_, _) => Padding(
                      padding: const EdgeInsets.symmetric(vertical: 5),
                      child: Divider(
                        height: 1,
                        thickness: 0.7,
                        color: Theme.of(context)
                            .dividerColor
                            .withValues(alpha: 0.75),
                      ),
                    ),
                    itemBuilder: (context, index) {
                      final thread = chats[index];
                      final onSurface = Theme.of(context).colorScheme.onSurface;
                      final onSurfaceVariant =
                          Theme.of(context).colorScheme.onSurfaceVariant;
                      final hasUnread = thread.unreadCount > 0;

                      return Material(
                        color: Theme.of(context).cardColor,
                        borderRadius: BorderRadius.circular(12),
                        child: InkWell(
                          borderRadius: BorderRadius.circular(12),
                          onTap: () {
                            Navigator.of(context).push(
                              MaterialPageRoute<void>(
                                builder: (_) =>
                                    ChatDetailsScreen(threadId: thread.id),
                              ),
                            );
                          },
                          child: Container(
                            decoration: BoxDecoration(
                              borderRadius: BorderRadius.circular(12),
                              border: Border.all(
                                color: Theme.of(context).dividerColor,
                              ),
                            ),
                            padding: const EdgeInsets.symmetric(
                              horizontal: 14,
                              vertical: 12,
                            ),
                          child: Row(
                            children: [
                              CircleAvatar(
                                radius: 22,
                                backgroundColor: AppColors.primaryGreen
                                    .withValues(alpha: 0.12),
                                child: Text(
                                  thread.peerName.isNotEmpty
                                      ? thread.peerName[0].toUpperCase()
                                      : 'U',
                                  style: const TextStyle(
                                    fontSize: 16,
                                    fontWeight: FontWeight.w700,
                                    color: AppColors.primaryGreen,
                                  ),
                                ),
                              ),
                              const SizedBox(width: 12),
                              Expanded(
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Row(
                                      children: [
                                        Expanded(
                                          child: Text(
                                            thread.peerName,
                                            maxLines: 1,
                                            overflow: TextOverflow.ellipsis,
                                            style: TextStyle(
                                              fontSize: 14.5,
                                              fontWeight: hasUnread
                                                  ? FontWeight.w700
                                                  : FontWeight.w600,
                                              color: onSurface,
                                            ),
                                          ),
                                        ),
                                        const SizedBox(width: 8),
                                        Text(
                                          thread.time,
                                          style: TextStyle(
                                            fontSize: 11,
                                            color: hasUnread
                                                ? AppColors.primaryGreen
                                                : onSurfaceVariant,
                                            fontWeight: hasUnread
                                                ? FontWeight.w600
                                                : FontWeight.w400,
                                          ),
                                        ),
                                      ],
                                    ),
                                    const SizedBox(height: 2),
                                    Text(
                                      thread.listing.title,
                                      maxLines: 1,
                                      overflow: TextOverflow.ellipsis,
                                      style: const TextStyle(
                                        fontSize: 11.5,
                                        fontWeight: FontWeight.w600,
                                        color: AppColors.primaryGreen,
                                      ),
                                    ),
                                    const SizedBox(height: 2),
                                    Row(
                                      children: [
                                        Expanded(
                                          child: Text(
                                            thread.lastMessage,
                                            maxLines: 1,
                                            overflow: TextOverflow.ellipsis,
                                            style: TextStyle(
                                              fontSize: 12.5,
                                              color: hasUnread
                                                  ? onSurface
                                                  : onSurfaceVariant,
                                              fontWeight: hasUnread
                                                  ? FontWeight.w500
                                                  : FontWeight.w400,
                                            ),
                                          ),
                                        ),
                                        if (hasUnread) ...[
                                          const SizedBox(width: 8),
                                          Container(
                                            constraints: const BoxConstraints(
                                              minWidth: 20,
                                            ),
                                            height: 20,
                                            padding: const EdgeInsets.symmetric(
                                              horizontal: 6,
                                            ),
                                            alignment: Alignment.center,
                                            decoration: BoxDecoration(
                                              color: AppColors.primaryGreen,
                                              borderRadius:
                                                  BorderRadius.circular(10),
                                            ),
                                            child: Text(
                                              '${thread.unreadCount}',
                                              style: const TextStyle(
                                                fontSize: 10.5,
                                                fontWeight: FontWeight.w700,
                                                color: AppColors.white,
                                              ),
                                            ),
                                          ),
                                        ],
                                      ],
                                    ),
                                  ],
                                ),
                              ),
                              const SizedBox(width: 10),
                              ClipRRect(
                                borderRadius: BorderRadius.circular(8),
                                child: LakkiListingImage(
                                  path: thread.listing.primaryImage,
                                  width: 46,
                                  height: 46,
                                  fit: BoxFit.cover,
                                ),
                              ),
                            ],
                          ),
                        ),
                      ),
                    );
                    },
                  ),
          ),
        ],
      ),
    );
  }
}
