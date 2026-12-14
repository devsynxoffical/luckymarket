import 'package:flutter/material.dart';

import '../data/marketplace_categories.dart';
import '../theme/app_colors.dart';
import '../widgets/main_widgets.dart';

/// OLX-style visual Category -> Subcategory selector with images and Other custom entry.
class CategorySelectionScreen extends StatefulWidget {
  const CategorySelectionScreen({
    super.key,
    this.initialCategory,
    this.initialSubcategory,
    this.isDialog = false,
  });

  final String? initialCategory;
  final String? initialSubcategory;
  final bool isDialog;

  static Future<({String category, String subcategory})?> show(
    BuildContext context, {
    String? initialCategory,
    String? initialSubcategory,
  }) {
    return showDialog<({String category, String subcategory})>(
      context: context,
      builder: (_) => Dialog(
        backgroundColor: Theme.of(context).cardColor,
        surfaceTintColor: Colors.transparent,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(18)),
        insetPadding: const EdgeInsets.symmetric(horizontal: 20, vertical: 36),
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 420, maxHeight: 580),
          child: CategorySelectionScreen(
            initialCategory: initialCategory,
            initialSubcategory: initialSubcategory,
            isDialog: true,
          ),
        ),
      ),
    );
  }

  @override
  State<CategorySelectionScreen> createState() =>
      _CategorySelectionScreenState();
}

class _CategorySelectionScreenState extends State<CategorySelectionScreen> {
  final TextEditingController _searchCtrl = TextEditingController();
  String _query = '';
  String? _selectedCategory;

  @override
  void initState() {
    super.initState();
    _selectedCategory = widget.initialCategory;
  }

  @override
  void dispose() {
    _searchCtrl.dispose();
    super.dispose();
  }

  Future<void> _handleSubcategoryTap(String category, String subcategory) async {
    Navigator.of(context).pop((category: category, subcategory: subcategory));
  }

  @override
  Widget build(BuildContext context) {
    final onSurface = Theme.of(context).colorScheme.onSurface;
    final dividerColor = Theme.of(context).dividerColor;
    final q = _query.trim().toLowerCase();

    final showingSubcategories = _selectedCategory != null;
    final categories = MarketplaceCategories.visualCategories
        .where((c) => q.isEmpty || c.name.toLowerCase().contains(q))
        .toList();
    final subcategories = showingSubcategories
        ? MarketplaceCategories.visualSubcategoriesFor(_selectedCategory!)
            .where((s) => q.isEmpty || s.name.toLowerCase().contains(q))
            .toList()
        : const <SubcategoryVisualItem>[];

    final bodyContent = Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        if (widget.isDialog)
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 14, 8, 6),
            child: Row(
              children: [
                if (showingSubcategories && widget.initialCategory == null)
                  IconButton(
                    icon: const Icon(Icons.arrow_back, size: 20),
                    padding: EdgeInsets.zero,
                    constraints: const BoxConstraints(),
                    onPressed: () {
                      setState(() {
                        _selectedCategory = null;
                        _searchCtrl.clear();
                        _query = '';
                      });
                    },
                  ),
                if (showingSubcategories && widget.initialCategory == null)
                  const SizedBox(width: 8),
                Expanded(
                  child: Text(
                    showingSubcategories
                        ? _selectedCategory!
                        : 'Select Category',
                    style: TextStyle(
                      fontSize: 16,
                      fontWeight: FontWeight.w700,
                      color: onSurface,
                    ),
                  ),
                ),
                IconButton(
                  icon: Icon(Icons.close, size: 20, color: onSurface),
                  onPressed: () => Navigator.of(context).pop(),
                ),
              ],
            ),
          ),
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 6, 16, 8),
          child: TextField(
            controller: _searchCtrl,
            onChanged: (v) => setState(() => _query = v),
            decoration: InputDecoration(
              hintText: showingSubcategories
                  ? 'Search subcategory...'
                  : 'Search category...',
              prefixIcon: const Icon(
                Icons.search,
                size: 20,
                color: AppColors.primaryGreen,
              ),
              isDense: true,
              contentPadding: const EdgeInsets.symmetric(
                horizontal: 12,
                vertical: 10,
              ),
            ),
          ),
        ),
        Flexible(
          child: ListView.separated(
            shrinkWrap: true,
            padding: const EdgeInsets.fromLTRB(12, 4, 12, 8),
            itemCount:
                showingSubcategories ? subcategories.length : categories.length,
            separatorBuilder: (_, _) => Divider(
              height: 1,
              color: dividerColor.withValues(alpha: 0.45),
            ),
            itemBuilder: (context, index) {
              if (showingSubcategories) {
                final sub = subcategories[index];
                final isSelected = sub.name == widget.initialSubcategory;
                return InkWell(
                  onTap: () =>
                      _handleSubcategoryTap(_selectedCategory!, sub.name),
                  borderRadius: BorderRadius.circular(10),
                  child: Padding(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 8,
                      vertical: 10,
                    ),
                    child: Row(
                      children: [
                        Container(
                          width: 36,
                          height: 36,
                          padding: const EdgeInsets.all(3),
                          decoration: BoxDecoration(
                            color: Colors.white,
                            borderRadius: BorderRadius.circular(8),
                            border: Border.all(
                              color: isSelected
                                  ? AppColors.primaryGreen
                                  : dividerColor.withValues(alpha: 0.6),
                            ),
                          ),
                          child: LakkiListingImage(
                            path: sub.imagePath,
                            fit: BoxFit.contain,
                          ),
                        ),
                        const SizedBox(width: 12),
                        Expanded(
                          child: Text(
                            sub.name,
                            style: TextStyle(
                              fontSize: 14,
                              fontWeight: isSelected
                                  ? FontWeight.w700
                                  : FontWeight.w600,
                              color: isSelected
                                  ? AppColors.primaryGreen
                                  : onSurface,
                            ),
                          ),
                        ),
                        Icon(
                          Icons.chevron_right,
                          size: 18,
                          color: onSurface.withValues(alpha: 0.55),
                        ),
                      ],
                    ),
                  ),
                );
              }

              final cat = categories[index];
              final isSelected = cat.name == widget.initialCategory;
              return InkWell(
                onTap: () {
                  setState(() {
                    _selectedCategory = cat.name;
                    _searchCtrl.clear();
                    _query = '';
                  });
                },
                borderRadius: BorderRadius.circular(10),
                child: Padding(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 8,
                    vertical: 10,
                  ),
                  child: Row(
                    children: [
                      Container(
                        width: 36,
                        height: 36,
                        padding: const EdgeInsets.all(3),
                        decoration: BoxDecoration(
                          color: Colors.white,
                          borderRadius: BorderRadius.circular(8),
                          border: Border.all(
                            color: isSelected
                                ? AppColors.primaryGreen
                                : dividerColor.withValues(alpha: 0.6),
                          ),
                        ),
                        child: LakkiListingImage(
                          path: cat.imagePath,
                          fit: BoxFit.contain,
                        ),
                      ),
                      const SizedBox(width: 12),
                      Expanded(
                        child: Text(
                          cat.name,
                          style: TextStyle(
                            fontSize: 14,
                            fontWeight:
                                isSelected ? FontWeight.w700 : FontWeight.w600,
                            color:
                                isSelected ? AppColors.primaryGreen : onSurface,
                          ),
                        ),
                      ),
                      Icon(
                        Icons.chevron_right,
                        size: 18,
                        color: onSurface.withValues(alpha: 0.55),
                      ),
                    ],
                  ),
                ),
              );
            },
          ),
        ),
        if (widget.isDialog)
          Padding(
            padding: const EdgeInsets.fromLTRB(12, 2, 16, 10),
            child: Align(
              alignment: Alignment.centerRight,
              child: TextButton(
                onPressed: () => Navigator.of(context).pop(),
                child: const Text(
                  'Close',
                  style: TextStyle(
                    color: AppColors.primaryGreen,
                    fontWeight: FontWeight.w700,
                  ),
                ),
              ),
            ),
          ),
      ],
    );

    if (widget.isDialog) {
      return bodyContent;
    }

    return Scaffold(
      appBar: AppBar(
        leading: IconButton(
          icon: const Icon(Icons.arrow_back),
          onPressed: () {
            if (showingSubcategories && widget.initialCategory == null) {
              setState(() {
                _selectedCategory = null;
                _searchCtrl.clear();
                _query = '';
              });
            } else {
              Navigator.of(context).pop();
            }
          },
        ),
        title: Text(
          showingSubcategories ? _selectedCategory! : 'Select Category',
        ),
      ),
      body: bodyContent,
    );
  }
}
