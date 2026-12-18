import { AccountType, CategorizationRule, Category, LedgerDocument } from '../types/finance';

export const DEFAULT_CATEGORIES: Category[] = [
  { id: 'hb_cat_9', name: 'Utilities', type: 'expense', parentId: null, sortOrder: 1 },
  { id: 'hb_cat_173', name: 'Gas', type: 'expense', parentId: 'hb_cat_9', sortOrder: 2 },
  { id: 'hb_cat_11', name: 'Cell Phone', type: 'expense', parentId: 'hb_cat_9', sortOrder: 3 },
  { id: 'hb_cat_19', name: 'Electricity', type: 'expense', parentId: 'hb_cat_9', sortOrder: 4 },
  { id: 'hb_cat_177', name: 'Bank Fees', type: 'expense', parentId: 'hb_cat_9', sortOrder: 5 },
  { id: 'hb_cat_165', name: 'Internet/TV', type: 'expense', parentId: 'hb_cat_9', sortOrder: 6 },
  { id: 'hb_cat_26', name: 'Water & Sewer', type: 'expense', parentId: 'hb_cat_9', sortOrder: 7 },
  { id: 'hb_cat_33', name: 'Clothing', type: 'expense', parentId: null, sortOrder: 8 },
  { id: 'hb_cat_40', name: 'Entertainment', type: 'expense', parentId: null, sortOrder: 9 },
  { id: 'hb_cat_162', name: 'Pets', type: 'expense', parentId: 'hb_cat_40', sortOrder: 10 },
  { id: 'hb_cat_42', name: 'Food', type: 'expense', parentId: null, sortOrder: 11 },
  { id: 'hb_cat_138', name: 'Alcohol', type: 'expense', parentId: 'hb_cat_42', sortOrder: 12 },
  { id: 'hb_cat_130', name: 'Dining out', type: 'expense', parentId: 'hb_cat_42', sortOrder: 13 },
  { id: 'hb_cat_129', name: 'Groceries', type: 'expense', parentId: 'hb_cat_42', sortOrder: 14 },
  { id: 'hb_cat_131', name: 'Property', type: 'expense', parentId: null, sortOrder: 15 },
  { id: 'hb_cat_160', name: 'Moving', type: 'expense', parentId: 'hb_cat_131', sortOrder: 16 },
  { id: 'hb_cat_134', name: 'Strata fees', type: 'expense', parentId: 'hb_cat_131', sortOrder: 17 },
  { id: 'hb_cat_133', name: 'Insurance', type: 'expense', parentId: 'hb_cat_131', sortOrder: 18 },
  { id: 'hb_cat_132', name: 'Mortgage', type: 'expense', parentId: 'hb_cat_131', sortOrder: 19 },
  { id: 'hb_cat_178', name: 'Maintenance', type: 'expense', parentId: 'hb_cat_131', sortOrder: 20 },
  { id: 'hb_cat_135', name: 'Home', type: 'expense', parentId: null, sortOrder: 21 },
  { id: 'hb_cat_136', name: 'Toys', type: 'expense', parentId: null, sortOrder: 22 },
  { id: 'hb_cat_137', name: 'Electronics', type: 'expense', parentId: 'hb_cat_136', sortOrder: 23 },
  { id: 'hb_cat_139', name: 'Transportation', type: 'expense', parentId: null, sortOrder: 24 },
  { id: 'hb_cat_150', name: 'Parking', type: 'expense', parentId: 'hb_cat_139', sortOrder: 25 },
  { id: 'hb_cat_182', name: 'Vehicle purchase', type: 'expense', parentId: 'hb_cat_139', sortOrder: 26 },
  { id: 'hb_cat_143', name: 'Car maintenance', type: 'expense', parentId: 'hb_cat_139', sortOrder: 27 },
  { id: 'hb_cat_142', name: 'Car insurance', type: 'expense', parentId: 'hb_cat_139', sortOrder: 28 },
  { id: 'hb_cat_141', name: 'Gas', type: 'expense', parentId: 'hb_cat_139', sortOrder: 29 },
  { id: 'hb_cat_140', name: 'Transit', type: 'expense', parentId: 'hb_cat_139', sortOrder: 30 },
  { id: 'hb_cat_144', name: 'Travel', type: 'expense', parentId: null, sortOrder: 31 },
  { id: 'hb_cat_149', name: 'Gifts', type: 'expense', parentId: 'hb_cat_144', sortOrder: 32 },
  { id: 'hb_cat_148', name: 'Entertainment', type: 'expense', parentId: 'hb_cat_144', sortOrder: 33 },
  { id: 'hb_cat_147', name: 'Transportation', type: 'expense', parentId: 'hb_cat_144', sortOrder: 34 },
  { id: 'hb_cat_146', name: 'Accomodation', type: 'expense', parentId: 'hb_cat_144', sortOrder: 35 },
  { id: 'hb_cat_145', name: 'Food', type: 'expense', parentId: 'hb_cat_144', sortOrder: 36 },
  { id: 'hb_cat_151', name: 'Gifts', type: 'expense', parentId: null, sortOrder: 37 },
  { id: 'hb_cat_152', name: 'Charity', type: 'expense', parentId: 'hb_cat_151', sortOrder: 38 },
  { id: 'hb_cat_153', name: 'Income', type: 'income', parentId: null, sortOrder: 39 },
  { id: 'hb_cat_158', name: 'Tax Refund', type: 'income', parentId: 'hb_cat_153', sortOrder: 40 },
  { id: 'hb_cat_181', name: 'Marketplace Sales', type: 'income', parentId: 'hb_cat_153', sortOrder: 41 },
  { id: 'hb_cat_180', name: 'Gift', type: 'income', parentId: 'hb_cat_153', sortOrder: 42 },
  { id: 'hb_cat_179', name: 'Coffee Sales', type: 'income', parentId: 'hb_cat_153', sortOrder: 43 },
  { id: 'hb_cat_166', name: 'Cashback/bonuses', type: 'income', parentId: 'hb_cat_153', sortOrder: 44 },
  { id: 'hb_cat_154', name: 'ACL', type: 'income', parentId: 'hb_cat_153', sortOrder: 45 },
  { id: 'hb_cat_176', name: 'Government Benefits', type: 'income', parentId: 'hb_cat_153', sortOrder: 46 },
  { id: 'hb_cat_175', name: 'Anthony Salary', type: 'income', parentId: 'hb_cat_153', sortOrder: 47 },
  { id: 'hb_cat_174', name: 'Jen Salary', type: 'income', parentId: 'hb_cat_153', sortOrder: 48 },
  { id: 'hb_cat_155', name: 'Healthcare', type: 'expense', parentId: null, sortOrder: 49 },
  { id: 'hb_cat_168', name: 'Covered Expenses', type: 'expense', parentId: 'hb_cat_155', sortOrder: 50 },
  { id: 'hb_cat_156', name: 'Cash', type: 'excluded', parentId: null, sortOrder: 51 },
  { id: 'hb_cat_172', name: 'Interest', type: 'income', parentId: 'hb_cat_153', sortOrder: 52 },
  { id: 'hb_cat_171', name: 'Transfer', type: 'excluded', parentId: 'hb_cat_156', sortOrder: 53 },
  { id: 'hb_cat_167', name: 'Credit Payment', type: 'excluded', parentId: 'hb_cat_156', sortOrder: 54 },
  { id: 'hb_cat_157', name: 'Interest', type: 'expense', parentId: null, sortOrder: 55 },
  { id: 'hb_cat_159', name: 'Education', type: 'expense', parentId: null, sortOrder: 56 },
  { id: 'hb_cat_161', name: 'Wedding', type: 'expense', parentId: null, sortOrder: 57 },
  { id: 'hb_cat_163', name: 'Work expense', type: 'expense', parentId: null, sortOrder: 58 },
  { id: 'hb_cat_164', name: 'Childcare', type: 'expense', parentId: null, sortOrder: 59 },
  { id: 'hb_cat_170', name: 'Reimbursed', type: 'expense', parentId: null, sortOrder: 60 },
];

export const DEFAULT_RULES: CategorizationRule[] = [
  { id: 'hb_rule_1', keyword: 'lowes', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_135', priority: 1, enabled: true },
  { id: 'hb_rule_2', keyword: 'usa gasoline', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_141', priority: 2, enabled: true },
  { id: 'hb_rule_3', keyword: 'coquitlam yig', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_129', priority: 3, enabled: true },
  { id: 'hb_rule_4', keyword: 'futureshop', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_137', priority: 4, enabled: true },
  { id: 'hb_rule_5', keyword: 'translink', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_140', priority: 5, enabled: true },
  { id: 'hb_rule_6', keyword: 'gasbar', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_141', priority: 6, enabled: true },
  { id: 'hb_rule_7', keyword: 'texaco', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_141', priority: 7, enabled: true },
  { id: 'hb_rule_8', keyword: 'kfc', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_130', priority: 8, enabled: true },
  { id: 'hb_rule_9', keyword: 'pho phu', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_130', priority: 9, enabled: true },
  { id: 'hb_rule_10', keyword: 'a & w', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_130', priority: 10, enabled: true },
  { id: 'hb_rule_11', keyword: 'house of tofu', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_130', priority: 11, enabled: true },
  { id: 'hb_rule_12', keyword: 'new pacific', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_129', priority: 12, enabled: true },
  { id: 'hb_rule_13', keyword: 'kin\'s', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_129', priority: 13, enabled: true },
  { id: 'hb_rule_14', keyword: 'marketplace iga', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_129', priority: 14, enabled: true },
  { id: 'hb_rule_15', keyword: 'easypark', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_150', priority: 15, enabled: true },
  { id: 'hb_rule_16', keyword: 'pho hoa', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_130', priority: 16, enabled: true },
  { id: 'hb_rule_17', keyword: 'acl serv', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_154', priority: 17, enabled: true },
  { id: 'hb_rule_18', keyword: 'bell mobility', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_11', priority: 18, enabled: true },
  { id: 'hb_rule_19', keyword: 'bc hydro', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_19', priority: 19, enabled: true },
  { id: 'hb_rule_20', keyword: 'extra foods', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_129', priority: 20, enabled: true },
  { id: 'hb_rule_21', keyword: 'save on', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_129', priority: 21, enabled: true },
  { id: 'hb_rule_22', keyword: 'ross stores', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_33', priority: 22, enabled: true },
  { id: 'hb_rule_23', keyword: 'subway', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_130', priority: 23, enabled: true },
  { id: 'hb_rule_24', keyword: 'chevron', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_141', priority: 24, enabled: true },
  { id: 'hb_rule_25', keyword: 'starbucks', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_130', priority: 25, enabled: true },
  { id: 'hb_rule_26', keyword: 'famous player', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_40', priority: 26, enabled: true },
  { id: 'hb_rule_27', keyword: 'h - mart', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_129', priority: 27, enabled: true },
  { id: 'hb_rule_28', keyword: 'guess', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_33', priority: 28, enabled: true },
  { id: 'hb_rule_29', keyword: 'rw & co', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_33', priority: 29, enabled: true },
  { id: 'hb_rule_30', keyword: 'real cdn', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_129', priority: 30, enabled: true },
  { id: 'hb_rule_31', keyword: 'dealextreme', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_137', priority: 31, enabled: true },
  { id: 'hb_rule_32', keyword: 'ikea', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_135', priority: 32, enabled: true },
  { id: 'hb_rule_33', keyword: 'ncix', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_137', priority: 33, enabled: true },
  { id: 'hb_rule_34', keyword: 'liquor', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_138', priority: 34, enabled: true },
  { id: 'hb_rule_35', keyword: 'mcdon', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_130', priority: 35, enabled: true },
  { id: 'hb_rule_36', keyword: 'best buy', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_137', priority: 36, enabled: true },
  { id: 'hb_rule_37', keyword: 'indigo', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_40', priority: 37, enabled: true },
  { id: 'hb_rule_38', keyword: 'thrifty foods', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_129', priority: 38, enabled: true },
  { id: 'hb_rule_39', keyword: 'sushi', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_130', priority: 39, enabled: true },
  { id: 'hb_rule_40', keyword: 'safeway', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_129', priority: 40, enabled: true },
  { id: 'hb_rule_41', keyword: 'cdn tire', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_135', priority: 41, enabled: true },
  { id: 'hb_rule_42', keyword: 't & t', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_129', priority: 42, enabled: true },
  { id: 'hb_rule_43', keyword: 'rona', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_135', priority: 43, enabled: true },
  { id: 'hb_rule_44', keyword: 'west coast express', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_140', priority: 44, enabled: true },
  { id: 'hb_rule_45', keyword: 'benkei', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_130', priority: 45, enabled: true },
  { id: 'hb_rule_46', keyword: 'gas bar', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_141', priority: 46, enabled: true },
  { id: 'hb_rule_47', keyword: 'supermarket', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_129', priority: 47, enabled: true },
  { id: 'hb_rule_48', keyword: 'abc stores', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_145', priority: 48, enabled: true },
  { id: 'hb_rule_49', keyword: 'shaw cablesystems', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_9', priority: 49, enabled: true },
  { id: 'hb_rule_50', keyword: 'wind mobile', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_11', priority: 50, enabled: true },
  { id: 'hb_rule_51', keyword: 'price smart', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_129', priority: 51, enabled: true },
  { id: 'hb_rule_52', keyword: 'pricesmart', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_129', priority: 52, enabled: true },
  { id: 'hb_rule_53', keyword: 'PETROCAN', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_141', priority: 53, enabled: true },
  { id: 'hb_rule_54', keyword: 'wal-mart', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_129', priority: 54, enabled: true },
  { id: 'hb_rule_55', keyword: 'impark', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_150', priority: 55, enabled: true },
  { id: 'hb_rule_56', keyword: 'cinema', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_40', priority: 56, enabled: true },
  { id: 'hb_rule_57', keyword: 'whitespot', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_130', priority: 57, enabled: true },
  { id: 'hb_rule_58', keyword: 'petcetera', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_162', priority: 58, enabled: true },
  { id: 'hb_rule_59', keyword: 'tisol', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_162', priority: 59, enabled: true },
  { id: 'hb_rule_60', keyword: 'vina', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_130', priority: 60, enabled: true },
  { id: 'hb_rule_61', keyword: 'island pets', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_162', priority: 61, enabled: true },
  { id: 'hb_rule_62', keyword: 'london drugs', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_129', priority: 62, enabled: true },
  { id: 'hb_rule_63', keyword: 'a&w', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_130', priority: 63, enabled: true },
  { id: 'hb_rule_64', keyword: 'medi spa', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_155', priority: 64, enabled: true },
  { id: 'hb_rule_65', keyword: 'hot pot', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_130', priority: 65, enabled: true },
  { id: 'hb_rule_66', keyword: 'big feet', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_155', priority: 66, enabled: true },
  { id: 'hb_rule_67', keyword: 'cactus club', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_130', priority: 67, enabled: true },
  { id: 'hb_rule_68', keyword: 'coffee', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_130', priority: 68, enabled: true },
  { id: 'hb_rule_69', keyword: 'parking', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_150', priority: 69, enabled: true },
  { id: 'hb_rule_70', keyword: 'port mann', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_141', priority: 70, enabled: true },
  { id: 'hb_rule_71', keyword: 'telus', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_9', priority: 71, enabled: true },
  { id: 'hb_rule_72', keyword: 'total wine', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_138', priority: 72, enabled: true },
  { id: 'hb_rule_73', keyword: 'steve nash', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_155', priority: 73, enabled: true },
  { id: 'hb_rule_74', keyword: 'queensborough landing', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_138', priority: 74, enabled: true },
  { id: 'hb_rule_75', keyword: 'tim hortons', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_130', priority: 75, enabled: true },
  { id: 'hb_rule_76', keyword: 'shell', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_141', priority: 76, enabled: true },
  { id: 'hb_rule_77', keyword: 'massage', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_155', priority: 77, enabled: true },
  { id: 'hb_rule_78', keyword: 'PEARL HOUSE', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_130', priority: 78, enabled: true },
  { id: 'hb_rule_79', keyword: 'RAMEN', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_130', priority: 79, enabled: true },
  { id: 'hb_rule_80', keyword: 'RESTAU', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_130', priority: 80, enabled: true },
  { id: 'hb_rule_81', keyword: 'KISHA POPPO', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_130', priority: 81, enabled: true },
  { id: 'hb_rule_82', keyword: 'WONTON', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_130', priority: 82, enabled: true },
  { id: 'hb_rule_83', keyword: 'GREEN LEMON', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_130', priority: 83, enabled: true },
  { id: 'hb_rule_84', keyword: 'EXOTIC INTERNATIONAL', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_129', priority: 84, enabled: true },
  { id: 'hb_rule_85', keyword: 'URBAN CAFE', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_130', priority: 85, enabled: true },
  { id: 'hb_rule_86', keyword: 'GRILL', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_130', priority: 86, enabled: true },
  { id: 'hb_rule_87', keyword: 'LEMONGRASS', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_130', priority: 87, enabled: true },
  { id: 'hb_rule_88', keyword: 'TANDOORI KONA', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_130', priority: 88, enabled: true },
  { id: 'hb_rule_89', keyword: 'ESPRESSO', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_130', priority: 89, enabled: true },
  { id: 'hb_rule_90', keyword: 'PIZZA', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_130', priority: 90, enabled: true },
  { id: 'hb_rule_91', keyword: 'STANFORDS', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_130', priority: 91, enabled: true },
  { id: 'hb_rule_92', keyword: 'RICHMOND YIG CITY', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_129', priority: 92, enabled: true },
  { id: 'hb_rule_93', keyword: 'tele pyt', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_167', priority: 93, enabled: true },
  { id: 'hb_rule_94', keyword: 'HON\'S', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_130', priority: 94, enabled: true },
  { id: 'hb_rule_95', keyword: 'ABERCROMBIE', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_33', priority: 95, enabled: true },
  { id: 'hb_rule_96', keyword: 'PUBLIC MOBILE', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_11', priority: 96, enabled: true },
  { id: 'hb_rule_97', keyword: 'payment thank you', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_167', priority: 97, enabled: true },
  { id: 'hb_rule_98', keyword: 'MARBLE SLAB', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_130', priority: 98, enabled: true },
  { id: 'hb_rule_99', keyword: 'HUB INT\'L', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_142', priority: 99, enabled: true },
  { id: 'hb_rule_100', keyword: 'ICBC', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_142', priority: 100, enabled: true },
  { id: 'hb_rule_101', keyword: 'MEAT SHOP', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_129', priority: 101, enabled: true },
  { id: 'hb_rule_102', keyword: 'NETFLIX', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_165', priority: 102, enabled: true },
  { id: 'hb_rule_103', keyword: 'IAAK TECHNO', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_165', priority: 103, enabled: true },
  { id: 'hb_rule_104', keyword: 'payment', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_167', priority: 104, enabled: true },
  { id: 'hb_rule_105', keyword: 'cash reward', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_167', priority: 105, enabled: true },
  { id: 'hb_rule_106', keyword: 'ironwood dental', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_168', priority: 106, enabled: true },
  { id: 'hb_rule_107', keyword: 'kore chiro', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_168', priority: 107, enabled: true },
  { id: 'hb_rule_108', keyword: 'dropbox', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_165', priority: 108, enabled: true },
  { id: 'hb_rule_109', keyword: 'exxon', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_141', priority: 109, enabled: true },
  { id: 'hb_rule_110', keyword: 'vancouver meat market', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_129', priority: 110, enabled: true },
  { id: 'hb_rule_111', keyword: 'surf media', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_165', priority: 111, enabled: true },
  { id: 'hb_rule_112', keyword: 'CITY OF VAN PAYBYPH', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_150', priority: 112, enabled: true },
  { id: 'hb_rule_113', keyword: 'EASY PARK', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_150', priority: 113, enabled: true },
  { id: 'hb_rule_114', keyword: 'freedom mobile', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_11', priority: 114, enabled: true },
  { id: 'hb_rule_115', keyword: 'persia foods', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_129', priority: 115, enabled: true },
  { id: 'hb_rule_116', keyword: 'google storage', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_165', priority: 116, enabled: true },
  { id: 'hb_rule_117', keyword: 'eddie bauer', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_33', priority: 117, enabled: true },
  { id: 'hb_rule_118', keyword: 'urban healing', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_168', priority: 118, enabled: true },
  { id: 'hb_rule_119', keyword: 'koodo mobile', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_11', priority: 119, enabled: true },
  { id: 'hb_rule_120', keyword: 'dsw #', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_33', priority: 120, enabled: true },
  { id: 'hb_rule_121', keyword: 'rw #', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_33', priority: 121, enabled: true },
  { id: 'hb_rule_122', keyword: 'sweetmarias', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_129', priority: 122, enabled: true },
  { id: 'hb_rule_123', keyword: 'dollarama', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_135', priority: 123, enabled: true },
  { id: 'hb_rule_124', keyword: 'auxi food', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_130', priority: 124, enabled: true },
  { id: 'hb_rule_125', keyword: 'cashback', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_166', priority: 125, enabled: true },
  { id: 'hb_rule_126', keyword: 'welk mart', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_135', priority: 126, enabled: true },
  { id: 'hb_rule_127', keyword: 'surfmedia', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_165', priority: 127, enabled: true },
  { id: 'hb_rule_128', keyword: 'pet valu', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_162', priority: 128, enabled: true },
  { id: 'hb_rule_129', keyword: 'airbnb', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_146', priority: 129, enabled: true },
  { id: 'hb_rule_130', keyword: 'wal*mart', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_129', priority: 130, enabled: true },
  { id: 'hb_rule_131', keyword: 'dollars & cents', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_135', priority: 131, enabled: true },
  { id: 'hb_rule_132', keyword: 'rwco', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_33', priority: 132, enabled: true },
  { id: 'hb_rule_133', keyword: 'donald\'s market', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_129', priority: 133, enabled: true },
  { id: 'hb_rule_134', keyword: 'body and soul', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_168', priority: 134, enabled: true },
  { id: 'hb_rule_135', keyword: 'compass autoload', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_140', priority: 135, enabled: true },
  { id: 'hb_rule_136', keyword: 'esso', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_141', priority: 136, enabled: true },
  { id: 'hb_rule_137', keyword: 'mobil', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_141', priority: 137, enabled: true },
  { id: 'hb_rule_138', keyword: 'bubble waffle', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_130', priority: 138, enabled: true },
  { id: 'hb_rule_139', keyword: 'old navy', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_33', priority: 139, enabled: true },
  { id: 'hb_rule_140', keyword: 'aeo canada', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_33', priority: 140, enabled: true },
  { id: 'hb_rule_141', keyword: 'oldnavy', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_33', priority: 141, enabled: true },
  { id: 'hb_rule_142', keyword: 'la vie en rose', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_33', priority: 142, enabled: true },
  { id: 'hb_rule_143', keyword: 'bananarepublic', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_33', priority: 143, enabled: true },
  { id: 'hb_rule_144', keyword: 'super save gas', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_141', priority: 144, enabled: true },
  { id: 'hb_rule_145', keyword: 'science world', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_40', priority: 145, enabled: true },
  { id: 'hb_rule_146', keyword: 'leichichina', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_136', priority: 146, enabled: true },
  { id: 'hb_rule_147', keyword: 'legends pub', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_130', priority: 147, enabled: true },
  { id: 'hb_rule_148', keyword: 'BC CTRL CU PMT', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_167', priority: 148, enabled: true },
  { id: 'hb_rule_149', keyword: 'NEW WESTMIN-UTL', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_19', priority: 149, enabled: true },
  { id: 'hb_rule_150', keyword: 'PETRO CANADA', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_141', priority: 150, enabled: true },
  { id: 'hb_rule_151', keyword: 'CITY OF VAN PAYBYPHONE', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_150', priority: 151, enabled: true },
  { id: 'hb_rule_152', keyword: 'SURF INTERNET', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_165', priority: 152, enabled: true },
  { id: 'hb_rule_153', keyword: 'PLAYSTATIONNETWORK', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_40', priority: 153, enabled: true },
  { id: 'hb_rule_154', keyword: 'BCF - HORSESHOE BAY', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_147', priority: 154, enabled: true },
  { id: 'hb_rule_155', keyword: 'WWW COSTCO CA', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_129', priority: 155, enabled: true },
  { id: 'hb_rule_156', keyword: 'COSTCO WHOLESALE W54', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_129', priority: 156, enabled: true },
  { id: 'hb_rule_157', keyword: 'QUEENSBOROUGH CENTEX', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_141', priority: 157, enabled: true },
  { id: 'hb_rule_158', keyword: 'FOODY WORLD', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_129', priority: 158, enabled: true },
  { id: 'hb_rule_159', keyword: 'STEAMGAMES', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_40', priority: 159, enabled: true },
  { id: 'hb_rule_160', keyword: 'PANDA CLINIC', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_155', priority: 160, enabled: true },
  { id: 'hb_rule_161', keyword: 'aliexpress', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_136', priority: 161, enabled: true },
  { id: 'hb_rule_162', keyword: 'COSTCO WHOLESALE', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_129', priority: 162, enabled: true },
  { id: 'hb_rule_163', keyword: 'AMZN Mktp', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_136', priority: 163, enabled: true },
  { id: 'hb_rule_164', keyword: 'SUNGIVEN FOODS CANADA', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_129', priority: 164, enabled: true },
  { id: 'hb_rule_165', keyword: 'INTERNET LIGHTSPEED', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_165', priority: 165, enabled: true },
  { id: 'hb_rule_166', keyword: 'LENOVO CANADA', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_137', priority: 166, enabled: true },
  { id: 'hb_rule_167', keyword: 'AMAZON', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_136', priority: 167, enabled: true },
  { id: 'hb_rule_168', keyword: 'PEDALHEADS', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_164', priority: 168, enabled: true },
  { id: 'hb_rule_169', keyword: 'THE HOME DEPOT', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_135', priority: 169, enabled: true },
  { id: 'hb_rule_170', keyword: 'Amazon.ca Prime Member', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_165', priority: 170, enabled: true },
  { id: 'hb_rule_171', keyword: 'WESTJET', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_147', priority: 171, enabled: true },
  { id: 'hb_rule_172', keyword: 'AIR CAN', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_147', priority: 172, enabled: true },
  { id: 'hb_rule_173', keyword: '4E MARTIAL ARTS', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_164', priority: 173, enabled: true },
  { id: 'hb_rule_174', keyword: 'TICKETMASTER CANADA', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_40', priority: 174, enabled: true },
  { id: 'hb_rule_175', keyword: 'CANADA COMPUTERS ONLIN', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_137', priority: 175, enabled: true },
  { id: 'hb_rule_176', keyword: 'NEWEGG CANADA INC', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_137', priority: 176, enabled: true },
  { id: 'hb_rule_177', keyword: 'AVIS RENT-A-CAR', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_147', priority: 177, enabled: true },
  { id: 'hb_rule_178', keyword: 'lordco', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_143', priority: 178, enabled: true },
  { id: 'hb_rule_179', keyword: 'princess auto', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_143', priority: 179, enabled: true },
  { id: 'hb_rule_180', keyword: 'from chequing account', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_167', priority: 180, enabled: true },
  { id: 'hb_rule_181', keyword: 'forest lawn memorial', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_170', priority: 181, enabled: true },
  { id: 'hb_rule_182', keyword: 'thank you royal bank', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_167', priority: 182, enabled: true },
  { id: 'hb_rule_183', keyword: 'Transfer out', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_171', priority: 183, enabled: true },
  { id: 'hb_rule_184', keyword: 'Transfer in', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_171', priority: 184, enabled: true },
  { id: 'hb_rule_185', keyword: 'Giveaway received', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_166', priority: 185, enabled: true },
  { id: 'hb_rule_187', keyword: 'Interest earned', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_172', priority: 186, enabled: true },
  { id: 'hb_rule_188', keyword: 'FortisBC', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_173', priority: 187, enabled: true },
  { id: 'hb_rule_189', keyword: 'Cash back - Credit card', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_166', priority: 188, enabled: true },
  { id: 'hb_rule_190', keyword: 'Payroll Deposit WOO', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_174', priority: 189, enabled: true },
  { id: 'hb_rule_191', keyword: 'ATM Withdrawal', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_171', priority: 190, enabled: true },
  { id: 'hb_rule_192', keyword: 'American Eagle', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_33', priority: 191, enabled: true },
  { id: 'hb_rule_193', keyword: 'CANADIAN TIRE', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_135', priority: 192, enabled: true },
  { id: 'hb_rule_194', keyword: 'Pre-Auth Debit.*Street', matchType: 'regex', appliesTo: 'all', categoryId: 'hb_cat_132', priority: 193, enabled: true },
  { id: 'hb_rule_195', keyword: 'Pre-Auth Debit.*GATEWAY', matchType: 'regex', appliesTo: 'all', categoryId: 'hb_cat_134', priority: 194, enabled: true },
  { id: 'hb_rule_196', keyword: 'PHO MAXIMA', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_130', priority: 195, enabled: true },
  { id: 'hb_rule_197', keyword: 'Pre-Auth Debit.*RFA.*', matchType: 'regex', appliesTo: 'all', categoryId: 'hb_cat_132', priority: 196, enabled: true },
  { id: 'hb_rule_198', keyword: 'Boeing', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_175', priority: 197, enabled: true },
  { id: 'hb_rule_199', keyword: 'Kumon Centre', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_159', priority: 198, enabled: true },
  { id: 'hb_rule_200', keyword: 'Juliette Arato-Bollivar', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_168', priority: 199, enabled: true },
  { id: 'hb_rule_201', keyword: 'Direct Deposit PAC BLUE CROSS', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_168', priority: 200, enabled: true },
  { id: 'hb_rule_202', keyword: 'Direct Deposit .*Canada Child Benefit', matchType: 'regex', appliesTo: 'all', categoryId: 'hb_cat_176', priority: 201, enabled: true },
  { id: 'hb_rule_203', keyword: 'Service Charge', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_177', priority: 202, enabled: true },
  { id: 'hb_rule_204', keyword: 'Direct Deposit ANTHONY SOO KAIM CANADA LIFE', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_168', priority: 203, enabled: true },
  { id: 'hb_rule_205', keyword: 'Direct Deposit ANTHONY SOO KAIM GREAT WEST LIFE', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_168', priority: 204, enabled: true },
  { id: 'hb_rule_206', keyword: 'Direct Deposit.*Tax Refund', matchType: 'regex', appliesTo: 'all', categoryId: 'hb_cat_158', priority: 205, enabled: true },
  { id: 'hb_rule_207', keyword: 'Direct Deposit.*BC TEACHERS FEDERATION', matchType: 'regex', appliesTo: 'all', categoryId: 'hb_cat_174', priority: 206, enabled: true },
  { id: 'hb_rule_208', keyword: 'Direct Deposit ANTHONY SOO KAIM SUNLIFE MED INS', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_168', priority: 207, enabled: true },
  { id: 'hb_rule_209', keyword: 'Trustflight', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_175', priority: 208, enabled: true },
  { id: 'hb_rule_210', keyword: 'ATM Wdrl', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_171', priority: 209, enabled: true },
  { id: 'hb_rule_211', keyword: 'Pre-Auth Debit BCS2592', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_134', priority: 210, enabled: true },
  { id: 'hb_rule_212', keyword: 'GRAB RIDES-EC', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_147', priority: 211, enabled: true },
  { id: 'hb_rule_213', keyword: 'BOOKING.COM', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_146', priority: 212, enabled: true },
  { id: 'hb_rule_214', keyword: 'MRPETS', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_162', priority: 213, enabled: true },
  { id: 'hb_rule_215', keyword: 'COMPASS ACCOUNT', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_140', priority: 214, enabled: true },
  { id: 'hb_rule_216', keyword: 'DISNEY PLUS', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_165', priority: 215, enabled: true },
  { id: 'hb_rule_217', keyword: 'PETROLEUM', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_141', priority: 216, enabled: true },
  { id: 'hb_rule_218', keyword: 'ROCK AUTO', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_143', priority: 217, enabled: true },
  { id: 'hb_rule_219', keyword: 'SMILETOWN DENTISTRY', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_155', priority: 218, enabled: true },
  { id: 'hb_rule_220', keyword: 'ZIPBY', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_150', priority: 219, enabled: true },
  { id: 'hb_rule_221', keyword: 'NEW WESTMIN-WTR', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_26', priority: 220, enabled: true },
  { id: 'hb_rule_222', keyword: 'PETRO-CANADA', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_141', priority: 221, enabled: true },
  { id: 'hb_rule_223', keyword: '4 ELEMENTS MARTIAL ART', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_164', priority: 222, enabled: true },
  { id: 'hb_rule_224', keyword: 'TAKE THE CAKE PATISSER', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_130', priority: 223, enabled: true },
  { id: 'hb_rule_225', keyword: 'SD 40 NEW WESTMINSTER', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_164', priority: 224, enabled: true },
  { id: 'hb_rule_226', keyword: 'BULK BARN', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_129', priority: 225, enabled: true },
  { id: 'hb_rule_227', keyword: 'DANA PANI INDIAN', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_130', priority: 226, enabled: true },
  { id: 'hb_rule_228', keyword: 'LOWE\'S', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_135', priority: 227, enabled: true },
  { id: 'hb_rule_229', keyword: 'PAIN FREE HEALTH', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_155', priority: 228, enabled: true },
  { id: 'hb_rule_230', keyword: 'SP 4CATS ARTS STUDI', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_40', priority: 229, enabled: true },
  { id: 'hb_rule_231', keyword: 'QUEENSBOROUGH COMM CTR', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_155', priority: 230, enabled: true },
  { id: 'hb_rule_232', keyword: 'VEGAS NAILS SPA', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_155', priority: 231, enabled: true },
  { id: 'hb_rule_233', keyword: 'NEW WESTMINSTER SD', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_164', priority: 232, enabled: true },
  { id: 'hb_rule_234', keyword: 'GARDEN CITY KOSHER BAKERY', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_129', priority: 233, enabled: true },
  { id: 'hb_rule_235', keyword: 'WHITE SPOT', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_130', priority: 234, enabled: true },
  { id: 'hb_rule_236', keyword: 'PARKS AND REC ONLINE', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_155', priority: 235, enabled: true },
  { id: 'hb_rule_237', keyword: 'PHO EXPRESS ANGKOR', matchType: 'contains', appliesTo: 'all', categoryId: 'hb_cat_130', priority: 236, enabled: true },
];

export function createEmptyLedger(currency = 'CAD'): LedgerDocument {
  return {
    version: 1,
    updatedAt: new Date().toISOString(),
    currency,
    categories: DEFAULT_CATEGORIES.map((c) => ({ ...c })),
    rules: DEFAULT_RULES.map((r) => ({ ...r })),
    transactions: [],
    closedAccounts: [],
    accountTypes: {},
  };
}

export const ACCOUNT_TYPE_OPTIONS: { value: AccountType; label: string }[] = [
  { value: 'cash', label: 'Physical Cash' },
  { value: 'chequing_savings', label: 'Chequing/Savings' },
  { value: 'credit', label: 'Credit' },
  { value: 'investment', label: 'Investment' },
];

export const ACCOUNT_TYPE_LABELS: Record<AccountType, string> = {
  cash: 'Physical Cash',
  chequing_savings: 'Chequing/Savings',
  credit: 'Credit',
  investment: 'Investment',
};

export function isAccountType(val: unknown): val is AccountType {
  return (
    val === 'cash' ||
    val === 'chequing_savings' ||
    val === 'credit' ||
    val === 'investment'
  );
}

export function getAccountTypeLabel(type?: AccountType | null): string | null {
  if (!type) return null;
  return ACCOUNT_TYPE_LABELS[type] ?? null;
}

export const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const FULL_MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const currencyFormatterCache = new Map<string, Intl.NumberFormat>();

function getCurrencyFormatter(currency: string, noCents: boolean): Intl.NumberFormat {
  const key = `${currency}:${noCents ? '1' : '0'}`;
  let formatter = currencyFormatterCache.get(key);
  if (!formatter) {
    formatter = new Intl.NumberFormat('en-CA', {
      style: 'currency',
      currency,
      minimumFractionDigits: noCents ? 0 : 2,
      maximumFractionDigits: noCents ? 0 : 2,
    });
    currencyFormatterCache.set(key, formatter);
  }
  return formatter;
}

export function formatCurrency(
  amount: number,
  currency = 'CAD',
  options?: { showPlus?: boolean; compact?: boolean; wholeDollars?: boolean }
): string {
  const safeAmount = Number.isFinite(amount) ? amount : 0;
  if (options?.wholeDollars) {
    const rounded = Math.round(safeAmount);
    const absRounded = Math.abs(rounded);
    const formatted = getCurrencyFormatter(currency, true).format(absRounded);
    if (rounded < 0) return `-${formatted}`;
    if (rounded > 0 && options?.showPlus) return `+${formatted}`;
    return formatted;
  }

  const abs = Math.abs(safeAmount);
  const useCompact = Boolean(options?.compact && abs >= 100);
  const formatted = getCurrencyFormatter(currency, useCompact).format(abs);
  if (safeAmount < -0.004) return `-${formatted}`;
  if (safeAmount > 0.004 && options?.showPlus) return `+${formatted}`;
  return formatted;
}

export function buildCategoryDisplayNameMap(categories: Category[]): Map<string, string> {
  const byId = new Map<string, Category>();
  for (const cat of categories) {
    byId.set(cat.id, cat);
  }
  const names = new Map<string, string>();
  for (const cat of categories) {
    if (cat.parentId) {
      const parent = byId.get(cat.parentId);
      names.set(cat.id, parent ? `${parent.name} › ${cat.name}` : cat.name);
    } else {
      names.set(cat.id, cat.name);
    }
  }
  return names;
}

export function getCategoryDisplayName(categoryId: string | null, categories: Category[]): string {
  if (!categoryId) return 'Uncategorized';
  const cat = categories.find((c) => c.id === categoryId);
  if (!cat) return 'Uncategorized';
  if (cat.parentId) {
    const parent = categories.find((p) => p.id === cat.parentId);
    if (parent) return `${parent.name} › ${cat.name}`;
  }
  return cat.name;
}

export function generateId(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().slice(0, 12)}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}
