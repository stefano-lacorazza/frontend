import React, { useState, useCallback } from 'react';
import {
  StyleSheet,
  View,
  Text,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  Modal,
  TextInput,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useTheme } from '../theme/ThemeContext';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import { MaterialCommunityIcons } from '@expo/vector-icons';

interface Category {
  id: number;
  name: string;
  type: 'INCOME' | 'EXPENSE';
  icon: string;
  color: string;
}

interface Transaction {
  id: number;
  user: {
    id: number;
    username: string;
    first_name: string;
    last_name: string;
    initials: string;
    display_name: string;
  };
  category: number;
  category_detail: Category;
  amount: string;
  type: 'INCOME' | 'EXPENSE';
  description: string;
  date: string;
}

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

export default function TransactionsScreen() {
  const { colors, isDark } = useTheme();
  const { user } = useAuth();
  
  const [currentDate, setCurrentDate] = useState(new Date());
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  
  // Add Transaction Form State
  const [showAddModal, setShowAddModal] = useState(false);
  const [txType, setTxType] = useState<'INCOME' | 'EXPENSE'>('EXPENSE');
  const [amount, setAmount] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<Category | null>(null);
  const [description, setDescription] = useState('');
  const [txDateStr, setTxDateStr] = useState(''); // YYYY-MM-DD
  const [submitting, setSubmitting] = useState(false);

  const fetchTransactions = async (date: Date) => {
    const month = date.getMonth() + 1;
    const year = date.getFullYear();
    try {
      const res = await api.get('transactions/', { params: { month, year } });
      setTransactions(res.data);
    } catch (e) {
      console.warn('Failed to fetch transactions', e);
    }
  };

  const fetchCategories = async () => {
    try {
      const res = await api.get('categories/');
      setCategories(res.data);
    } catch (e) {
      console.warn('Failed to fetch categories', e);
    }
  };

  const loadData = async (date: Date) => {
    setLoading(true);
    await Promise.all([fetchTransactions(date), fetchCategories()]);
    setLoading(false);
  };

  useFocusEffect(
    useCallback(() => {
      loadData(currentDate);
    }, [currentDate])
  );

  const adjustMonth = (offset: number) => {
    const newDate = new Date(currentDate);
    newDate.setMonth(newDate.getMonth() + offset);
    setCurrentDate(newDate);
  };

  const handleOpenAddModal = () => {
    // Initialize form defaults
    setTxType('EXPENSE');
    setAmount('');
    setSelectedCategory(null);
    setDescription('');
    
    // Set date string to today in local time format YYYY-MM-DD
    const today = new Date();
    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, '0');
    const day = String(today.getDate()).padStart(2, '0');
    setTxDateStr(`${year}-${month}-${day}`);
    
    setShowAddModal(true);
  };

  const handleAddTransaction = async () => {
    const cleanAmount = parseFloat(amount);
    if (isNaN(cleanAmount) || cleanAmount <= 0) {
      Alert.alert('Error', 'Please enter a valid amount greater than 0');
      return;
    }
    if (!selectedCategory) {
      Alert.alert('Error', 'Please select a category');
      return;
    }
    // Verify date format
    const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
    if (!dateRegex.test(txDateStr)) {
      Alert.alert('Error', 'Date must be in YYYY-MM-DD format');
      return;
    }

    setSubmitting(true);
    try {
      const data = {
        category: selectedCategory.id,
        amount: cleanAmount.toFixed(2),
        type: txType,
        description: description.trim(),
        date: txDateStr
      };
      
      await api.post('transactions/', data);
      setShowAddModal(false);
      loadData(currentDate); // Reload
      Alert.alert('Success', 'Transaction logged successfully');
    } catch (e: any) {
      Alert.alert('Error', e.response?.data?.type || 'Failed to save transaction');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteTransaction = (id: number) => {
    Alert.alert(
      'Confirm Delete',
      'Are you sure you want to delete this transaction?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await api.delete(`transactions/${id}/`);
              loadData(currentDate);
              Alert.alert('Deleted', 'Transaction removed successfully');
            } catch (e) {
              Alert.alert('Error', 'Failed to delete transaction');
            }
          }
        }
      ]
    );
  };

  const formatCurrency = (val: number) => {
    return `$${Number(val).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };

  const filteredCategories = categories.filter(c => c.type === txType);
  const monthYearString = `${MONTH_NAMES[currentDate.getMonth()]} ${currentDate.getFullYear()}`;

  // Automatically select category when switching type if list has matching types
  const handleTypeChange = (type: 'INCOME' | 'EXPENSE') => {
    setTxType(type);
    setSelectedCategory(null);
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Month Selector */}
      <View style={[styles.monthSelector, { backgroundColor: colors.card, borderBottomColor: colors.border }]}>
        <TouchableOpacity onPress={() => adjustMonth(-1)} style={styles.arrowButton}>
          <MaterialCommunityIcons name="chevron-left" size={28} color={colors.text} />
        </TouchableOpacity>
        
        <Text style={[styles.monthText, { color: colors.text }]}>{monthYearString}</Text>
        
        <TouchableOpacity onPress={() => adjustMonth(1)} style={styles.arrowButton}>
          <MaterialCommunityIcons name="chevron-right" size={28} color={colors.text} />
        </TouchableOpacity>
      </View>

      {/* Transactions List */}
      {loading ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : transactions.length === 0 ? (
        <View style={styles.centerContainer}>
          <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
            No transactions found for this month.
          </Text>
        </View>
      ) : (
        <FlatList
          data={transactions}
          keyExtractor={(item) => item.id.toString()}
          contentContainerStyle={styles.listContainer}
          renderItem={({ item }) => (
            <TouchableOpacity
              onLongPress={() => handleDeleteTransaction(item.id)}
              activeOpacity={0.7}
              style={[styles.txItem, { backgroundColor: colors.card, borderColor: colors.border }]}
            >
              <View style={[styles.txCategoryIcon, { backgroundColor: item.category_detail.color + '20' }]}>
                <MaterialCommunityIcons name={item.category_detail.icon as any} size={24} color={item.category_detail.color} />
              </View>
              
              <View style={styles.txInfo}>
                <View style={styles.txHeaderRow}>
                  <Text style={[styles.txCategoryName, { color: colors.text }]}>
                    {item.category_detail.name}
                  </Text>
                  <Text style={[styles.txAmount, { color: item.type === 'INCOME' ? colors.income : colors.expense }]}>
                    {item.type === 'INCOME' ? '+' : '-'}{formatCurrency(Number(item.amount))}
                  </Text>
                </View>
                
                <View style={styles.txSubRow}>
                  <Text style={[styles.txDesc, { color: colors.textSecondary }]} numberOfLines={1}>
                    {item.description || 'No description'}
                  </Text>
                  <View style={[styles.userBadge, { backgroundColor: colors.border }]}>
                    <Text style={[styles.userBadgeText, { color: colors.text }]}>
                      {item.user.initials}
                    </Text>
                  </View>
                </View>

                <Text style={[styles.txDate, { color: colors.textSecondary }]}>
                  {item.date}
                </Text>
              </View>
            </TouchableOpacity>
          )}
        />
      )}

      {/* FAB (Floating Action Button) */}
      <TouchableOpacity
        style={[styles.fab, { backgroundColor: colors.primary }]}
        onPress={handleOpenAddModal}
      >
        <MaterialCommunityIcons name="plus" size={32} color="#FFFFFF" />
      </TouchableOpacity>

      {/* Add Transaction Modal */}
      <Modal
        visible={showAddModal}
        animationType="slide"
        onRequestClose={() => setShowAddModal(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={[styles.modalContainer, { backgroundColor: colors.background }]}
        >
          {/* Modal Header */}
          <View style={[styles.modalHeader, { borderBottomColor: colors.border }]}>
            <TouchableOpacity onPress={() => setShowAddModal(false)} style={styles.headerCloseBtn}>
              <MaterialCommunityIcons name="close" size={26} color={colors.text} />
            </TouchableOpacity>
            <Text style={[styles.modalHeaderTitle, { color: colors.text }]}>New Transaction</Text>
            <View style={{ width: 40 }} />
          </View>

          <ScrollView contentContainerStyle={styles.modalScroll}>
            {/* Toggle Income/Expense */}
            <View style={styles.toggleContainer}>
              <TouchableOpacity
                style={[
                  styles.toggleBtn,
                  txType === 'EXPENSE' && [styles.toggleActiveExpense, { backgroundColor: colors.expense }]
                ]}
                onPress={() => handleTypeChange('EXPENSE')}
              >
                <Text style={[styles.toggleText, txType === 'EXPENSE' && styles.toggleTextActive]}>Expense</Text>
              </TouchableOpacity>
              
              <TouchableOpacity
                style={[
                  styles.toggleBtn,
                  txType === 'INCOME' && [styles.toggleActiveIncome, { backgroundColor: colors.income }]
                ]}
                onPress={() => handleTypeChange('INCOME')}
              >
                <Text style={[styles.toggleText, txType === 'INCOME' && styles.toggleTextActive]}>Income</Text>
              </TouchableOpacity>
            </View>

            {/* Amount Input */}
            <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>Amount</Text>
            <View style={[styles.amountInputWrapper, { borderBottomColor: colors.primary }]}>
              <Text style={[styles.currencySymbol, { color: colors.text }]}>$</Text>
              <TextInput
                style={[styles.amountInput, { color: colors.text }]}
                placeholder="0.00"
                placeholderTextColor={colors.textSecondary}
                value={amount}
                onChangeText={setAmount}
                keyboardType="decimal-pad"
                autoFocus
              />
            </View>

            {/* Date Input */}
            <Text style={[styles.inputLabel, { color: colors.textSecondary, marginTop: 20 }]}>Date (YYYY-MM-DD)</Text>
            <View style={[styles.dateRow]}>
              <TextInput
                style={[styles.dateInput, { color: colors.text, borderColor: colors.border, backgroundColor: colors.card }]}
                value={txDateStr}
                onChangeText={setTxDateStr}
                placeholder="YYYY-MM-DD"
                placeholderTextColor={colors.textSecondary}
              />
              <View style={styles.quickDateContainer}>
                <TouchableOpacity
                  style={[styles.quickDateBtn, { backgroundColor: colors.border }]}
                  onPress={() => {
                    const today = new Date();
                    setTxDateStr(`${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`);
                  }}
                >
                  <Text style={[styles.quickDateText, { color: colors.text }]}>Today</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.quickDateBtn, { backgroundColor: colors.border }]}
                  onPress={() => {
                    const yest = new Date();
                    yest.setDate(yest.getDate() - 1);
                    setTxDateStr(`${yest.getFullYear()}-${String(yest.getMonth() + 1).padStart(2, '0')}-${String(yest.getDate()).padStart(2, '0')}`);
                  }}
                >
                  <Text style={[styles.quickDateText, { color: colors.text }]}>Yest.</Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* Category Grid */}
            <Text style={[styles.inputLabel, { color: colors.textSecondary, marginTop: 24 }]}>Category</Text>
            <View style={styles.categoryGrid}>
              {filteredCategories.map((cat) => {
                const isSelected = selectedCategory?.id === cat.id;
                return (
                  <TouchableOpacity
                    key={cat.id}
                    onPress={() => setSelectedCategory(cat)}
                    style={[
                      styles.categoryCard,
                      { backgroundColor: colors.card, borderColor: isSelected ? cat.color : colors.border },
                      isSelected && { borderWidth: 2 }
                    ]}
                  >
                    <View style={[styles.categoryIconCircle, { backgroundColor: cat.color + '20' }]}>
                      <MaterialCommunityIcons name={cat.icon as any} size={24} color={cat.color} />
                    </View>
                    <Text style={[styles.categoryName, { color: colors.text }]} numberOfLines={1}>
                      {cat.name}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Description */}
            <Text style={[styles.inputLabel, { color: colors.textSecondary, marginTop: 24 }]}>Description / Notes</Text>
            <TextInput
              style={[styles.descInput, { color: colors.text, borderColor: colors.border, backgroundColor: colors.card }]}
              placeholder="e.g. Weekly supermarket shopping"
              placeholderTextColor={colors.textSecondary}
              value={description}
              onChangeText={setDescription}
              multiline
              numberOfLines={2}
            />

            {/* Save Button */}
            <TouchableOpacity
              style={[styles.saveBtn, { backgroundColor: colors.primary }]}
              onPress={handleAddTransaction}
              disabled={submitting}
            >
              {submitting ? (
                <ActivityIndicator color="#FFFFFF" size="small" />
              ) : (
                <Text style={styles.saveBtnText}>Save Transaction</Text>
              )}
            </TouchableOpacity>
          </ScrollView>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  monthSelector: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
  },
  arrowButton: {
    padding: 8,
  },
  monthText: {
    fontSize: 18,
    fontWeight: 'bold',
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  emptyText: {
    fontSize: 15,
  },
  listContainer: {
    padding: 16,
    paddingBottom: 90, // Leave room for FAB
    gap: 12,
  },
  txItem: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 4,
    elevation: 1,
  },
  txCategoryIcon: {
    width: 46,
    height: 46,
    borderRadius: 23,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 14,
  },
  txInfo: {
    flex: 1,
  },
  txHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  txCategoryName: {
    fontSize: 15,
    fontWeight: '600',
  },
  txAmount: {
    fontSize: 16,
    fontWeight: 'bold',
  },
  txSubRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 4,
  },
  txDesc: {
    fontSize: 13,
    flex: 1,
    marginRight: 10,
  },
  userBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 8,
  },
  userBadgeText: {
    fontSize: 9,
    fontWeight: 'bold',
  },
  txDate: {
    fontSize: 10,
    marginTop: 4,
  },
  fab: {
    position: 'absolute',
    bottom: 24,
    right: 24,
    width: 60,
    height: 60,
    borderRadius: 30,
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.3,
    shadowRadius: 5,
  },
  modalContainer: {
    flex: 1,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
  },
  headerCloseBtn: {
    padding: 6,
  },
  modalHeaderTitle: {
    fontSize: 18,
    fontWeight: 'bold',
  },
  modalScroll: {
    padding: 20,
  },
  toggleContainer: {
    flexDirection: 'row',
    borderRadius: 8,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    height: 46,
    marginBottom: 20,
  },
  toggleBtn: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F3F4F6',
  },
  toggleActiveExpense: {
    backgroundColor: '#EF4444',
  },
  toggleActiveIncome: {
    backgroundColor: '#10B981',
  },
  toggleText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#6B7280',
  },
  toggleTextActive: {
    color: '#FFFFFF',
  },
  inputLabel: {
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 8,
  },
  amountInputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 2,
    paddingBottom: 4,
    marginBottom: 10,
  },
  currencySymbol: {
    fontSize: 32,
    fontWeight: '600',
    marginRight: 6,
  },
  amountInput: {
    flex: 1,
    fontSize: 36,
    fontWeight: 'bold',
    height: 54,
  },
  dateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  dateInput: {
    flex: 1,
    height: 48,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 14,
    fontSize: 15,
  },
  quickDateContainer: {
    flexDirection: 'row',
    gap: 8,
  },
  quickDateBtn: {
    height: 48,
    paddingHorizontal: 12,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  quickDateText: {
    fontSize: 13,
    fontWeight: '600',
  },
  categoryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 10,
  },
  categoryCard: {
    width: '31%', // roughly 3 per row
    paddingVertical: 14,
    paddingHorizontal: 8,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
  },
  categoryIconCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  categoryName: {
    fontSize: 12,
    fontWeight: '500',
    textAlign: 'center',
  },
  descInput: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 15,
    height: 64,
    textAlignVertical: 'top',
  },
  saveBtn: {
    height: 52,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 32,
    marginBottom: 40,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  saveBtnText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: 'bold',
  },
});
