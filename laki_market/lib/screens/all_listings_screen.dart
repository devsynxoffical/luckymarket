import 'package:flutter/material.dart';

import '../state/app_state.dart';
import '../theme/app_colors.dart';
import '../widgets/main_widgets.dart';
import 'listing_details_screen.dart';

/// Full-screen paginated listings view opened from Home "See All".
class AllListingsScreen extends StatefulWidget {
  const AllListingsScreen({
    super.key,
    required this.title,
    this.query = '',
    this.category = 'All',
    this.province = 'All Pakistan',
    this.district = 'All Districts',
    this.area = 'All Areas',
    this.minPrice,
    this.maxPrice,
    this.sortBy = 'newest',
    this.showSold = false,
  });

  final String title;
  final String query;
  final String category;
  final String province;
  final String district;
  final String area;
  final int? minPrice;
  final int? maxPrice;
  final String sortBy;
  final bool showSold;

  @override
  State<AllListingsScreen> createState() => _AllListingsScreenState();
}

class _AllListingsScreenState extends State<AllListingsScreen> {
  final ScrollController _scrollCtrl = ScrollController();
  int _visibleCount = 12;

  @override
  void initState() {
    super.initState();
    _scrollCtrl.addListener(_onScroll);
  }

  @override
  void dispose() {
    _scrollCtrl.dispose();
    super.dispose();
  }

  void _onScroll() {
    if (_scrollCtrl.position.pixels >=
        _scrollCtrl.position.maxScrollExtent - 160) {
      setState(() => _visibleCount += 12);
    }
  }

  @override
  Widget build(BuildContext context) {
    final state = AppScope.of(context);
    final items = state.searchListings(
      query: widget.query,
      category: widget.category,
      province: widget.province,
      district: widget.district,
      area: widget.area,
      minPrice: widget.minPrice,
      maxPrice: widget.maxPrice,
      sortBy: widget.sortBy,
      showSold: widget.showSold,
    );
    final shown = items.take(_visibleCount).toList();
    final onSurface = Theme.of(context).colorScheme.onSurface;
    final onSurfaceVariant = Theme.of(context).colorScheme.onSurfaceVariant;

    return Scaffold(
      appBar: AppBar(title: Text(widget.title)),
      body: shown.isEmpty
          ? const Center(child: Text('No listings found'))
          : GridView.builder(
              controller: _scrollCtrl,
              padding: const EdgeInsets.all(16),
              gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
                crossAxisCount: 2,
                mainAxisSpacing: 10,
                crossAxisSpacing: 10,
                childAspectRatio: 0.78,
              ),
              itemCount: shown.length,
              itemBuilder: (context, index) {
                final item = shown[index];
                return InkWell(
                  onTap: () {
                    state.recordView(item.id);
                    Navigator.of(context).push(
                      MaterialPageRoute<void>(
                        builder: (_) => ListingDetailsScreen(listing: item),
                      ),
                    );
                  },
                  borderRadius: BorderRadius.circular(10),
                  child: Container(
                    decoration: BoxDecoration(
                      color: Theme.of(context).cardColor,
                      borderRadius: BorderRadius.circular(10),
                      border:
                          Border.all(color: Theme.of(context).dividerColor),
                    ),
                    clipBehavior: Clip.antiAlias,
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Expanded(
                          child: LakkiListingImage(
                            path: item.primaryImage,
                            fit: BoxFit.cover,
                          ),
                        ),
                        Padding(
                          padding: const EdgeInsets.fromLTRB(9, 8, 9, 9),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                item.formattedPrice,
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                                style: const TextStyle(
                                  fontSize: 13.5,
                                  fontWeight: FontWeight.w700,
                                  color: AppColors.primaryGreen,
                                ),
                              ),
                              const SizedBox(height: 2),
                              Text(
                                item.displayTitle(state.isUrdu),
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                                style: TextStyle(
                                  fontSize: 12.5,
                                  fontWeight: FontWeight.w600,
                                  color: onSurface,
                                ),
                              ),
                              const SizedBox(height: 2),
                              Text(
                                item.locationText,
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                                style: TextStyle(
                                  fontSize: 11,
                                  color: onSurfaceVariant,
                                ),
                              ),
                            ],
                          ),
                        ),
                      ],
                    ),
                  ),
                );
              },
            ),
    );
  }
}
