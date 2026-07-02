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
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useTheme } from '../theme/ThemeContext';
import api from '../services/api';
import { MaterialCommunityIcons } from '@expo/vector-icons';

interface Category {
  id: number;
  name: string;
  type: 'INCOME' | 'EXPENSE';
  icon: string;
  color: string;
}

interface BudgetProgress {
  budget_id?: number;  // Optional if not set yet
  category_id: number;
  category_name: string;
  category_color: string;
  category_icon: string;
  budget_amount: number;
  actual_spent: number;
  remaining: number;
  percentage: number;
}

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

export default function BudgetsScreen() {
  const { colors, isDark } = useTheme();
  
  const [currentDate, setCurrentDate] = useState(new Date());
  const [loading, setLoading] = useState(true);
  const [budgetList, setBudgetList] = useState<BudgetProgress[]>([]);
  
  // Edit Modal State
  const [showEditModal, setShowEditModal] = useState(false);
  const [selectedBudget, setSelectedBudget] = useState<BudgetProgress | null>(null);
  const [budgetAmount, setBudgetAmount] = useState('');
  const [saving, setSaving] = useState(false);

  const fetchBudgets = async (date: Date) => {
    setLoading(true);
    const month = date.getMonth() + 1;
    const year = date.getFullYear();
    
    try {
      // First, get all expense categories
      const catRes = await api.get('categories/');
      const expenseCategories: Category[] = catRes.data.filter((c: Category) => c.type === 'EXPENSE');

      // Next, fetch dashboard stats to get budget progress details
      const dashRes = await api.get('dashboard/', { params: { month, year } });
      const currentBudgets: BudgetProgress[] = dashRes.data.user_budget_progress;

      // Merge them: We want to display ALL expense categories.
      // If a category has no budget set for this month, we display it with budget_amount: 0.
      const mergedList: BudgetProgress[] = expenseCategories.map(cat => {
        const activeBudget = currentBudgets.find(b => b.category_id === cat.id);
        if (activeBudget) {
          return activeBudget;
        } else {
          return {
            category_id: cat.id,
            category_name: cat.name,
            category_color: cat.color,
            category_icon: cat.icon,
            budget_amount: 0,
            actual_spent: 0,
            remaining: 0,
            percentage: 0
          };
        }
      });

      setBudgetList(mergedList);
    } catch (e) {
      console.warn('Failed to fetch budget progress list', e);
    } finally {
      setLoading(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      fetchBudgets(currentDate);
    }, [currentDate])
  );

  const adjustMonth = (offset: number) => {
    const newDate = new Date(currentDate);
    newDate.setMonth(newDate.getMonth() + offset);
    setCurrentDate(newDate);
  };

  const handleOpenEditModal = (item: BudgetProgress) => {
    setSelectedBudget(item);
    setBudgetAmount(item.budget_amount > 0 ? item.budget_amount.toFixed(2) : '');
    setShowEditModal(true);
  };

  const handleSaveBudget = async () => {
    if (!selectedBudget) return;
    
    const cleanAmount = parseFloat(budgetAmount);
    if (isNaN(cleanAmount) || cleanAmount < 0) {
      Alert.alert('Error', 'Please enter a valid budget amount');
      return;
    }

    setSaving(true);
    const month = currentDate.getMonth() + 1;
    const year = currentDate.getFullYear();

    try {
      if (selectedBudget.budget_id) {
        // Update existing budget
        if (cleanAmount === 0) {
          // If amount is set to 0, delete the budget record
          await api.delete(`budgets/${selectedBudget.budget_id}/`);
        } else {
          await api.patch(`budgets/${selectedBudget.budget_id}/`, {
            amount: cleanAmount.toFixed(2)
          });
        }
      } else if (cleanAmount > 0) {
        // Create new budget record
        await api.post('budgets/', {
          category: selectedBudget.category_id,
          amount: cleanAmount.toFixed(2),
          month,
          year
        });
      }
      
      setShowEditModal(false);
      fetchBudgets(currentDate);
      Alert.alert('Success', 'Budget limit saved successfully');
    } catch (e) {
      Alert.alert('Error', 'Failed to save budget');
    } finally {
      setSaving(false);
    }
  };

  const getProgressBarColor = (percentage: number) => {
    if (percentage >= 100) return colors.danger;
    if (percentage >= 85) return colors.warning;
    return colors.primary;
  };

  const formatCurrency = (val: number) => {
    return `$${Number(val).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };

  const monthYearString = `${MONTH_NAMES[currentDate.getMonth()]} ${currentDate.getFullYear()}`;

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

      {/* Budgets List */}
      {loading ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : (
        <FlatList
          data={budgetList}
          keyExtractor={(item) => item.category_id.toString()}
          contentContainerStyle={styles.listContainer}
          renderItem={({ item }) => {
            const hasBudget = item.budget_amount > 0;
            return (
              <TouchableOpacity
                onPress={() => handleOpenEditModal(item)}
                activeOpacity={0.7}
                style={[styles.budgetItem, { backgroundColor: colors.card, borderColor: colors.border }]}
              >
                <View style={styles.budgetHeader}>
                  <View style={styles.categoryInfo}>
                    <View style={[styles.categoryIconCircle, { backgroundColor: item.category_color + '20' }]}>
                      <MaterialCommunityIcons name={item.category_icon as any} size={24} color={item.category_color} />
                    </View>
                    <Text style={[styles.categoryName, { color: colors.text }]}>
                      {item.category_name}
                    </Text>
                  </View>
                  
                  <View style={styles.amountInfo}>
                    <Text style={[styles.spentText, { color: colors.text }]}>
                      {formatCurrency(item.actual_spent)}
                    </Text>
                    <Text style={[styles.limitText, { color: colors.textSecondary }]}>
                      / {hasBudget ? formatCurrency(item.budget_amount) : '$0.00'}
                    </Text>
                  </View>
                </View>

                {hasBudget ? (
                  <View style={styles.progressContainer}>
                    <View style={[styles.progressBarBg, { backgroundColor: colors.border }]}>
                      <View
                        style={[
                          styles.progressBarFill,
                          {
                            backgroundColor: getProgressBarColor(item.percentage),
                            width: `${Math.min(item.percentage, 100)}%`,
                          },
                        ]}
                      />
                    </View>
                    <View style={styles.progressTextRow}>
                      <Text style={[styles.remainingText, { color: item.remaining >= 0 ? colors.textSecondary : colors.danger }]}>
                        {item.remaining >= 0 ? `${formatCurrency(item.remaining)} remaining` : `${formatCurrency(Math.abs(item.remaining))} over budget`}
                      </Text>
                      <Text style={[styles.percentageText, { color: colors.textSecondary }]}>
                        {item.percentage.toFixed(0)}%
                      </Text>
                    </View>
                  </View>
                ) : (
                  <Text style={[styles.noBudgetText, { color: colors.textSecondary }]}>
                    No budget set. Tap to configure.
                  </Text>
                )}
              </TouchableOpacity>
            );
          }}
        />
      )}

      {/* Edit Budget Modal */}
      <Modal
        visible={showEditModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowEditModal(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalOverlay}
        >
          <View style={[styles.modalCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[styles.modalTitle, { color: colors.text }]}>
              {selectedBudget?.budget_id ? 'Edit Budget' : 'Set Budget'}
            </Text>
            <Text style={[styles.modalSubtitle, { color: colors.textSecondary }]}>
              Configure your monthly spending limit for <Text style={{ fontWeight: 'bold', color: selectedBudget?.category_color }}>{selectedBudget?.category_name}</Text>:
            </Text>
            
            <View style={[styles.amountInputWrapper, { borderBottomColor: colors.primary }]}>
              <Text style={[styles.currencySymbol, { color: colors.text }]}>$</Text>
              <TextInput
                style={[styles.amountInput, { color: colors.text }]}
                value={budgetAmount}
                onChangeText={setBudgetAmount}
                placeholder="0.00"
                placeholderTextColor={colors.textSecondary}
                keyboardType="decimal-pad"
                autoFocus
              />
            </View>
            
            <View style={styles.modalButtonContainer}>
              <TouchableOpacity
                style={[styles.modalButton, styles.cancelButton, { borderColor: colors.border }]}
                onPress={() => setShowEditModal(false)}
                disabled={saving}
              >
                <Text style={[styles.cancelButtonText, { color: colors.textSecondary }]}>Cancel</Text>
              </TouchableOpacity>
              
              <TouchableOpacity
                style={[styles.modalButton, { backgroundColor: colors.primary }]}
                onPress={handleSaveBudget}
                disabled={saving}
              >
                {saving ? (
                  <ActivityIndicator color="#FFFFFF" size="small" />
                ) : (
                  <Text style={styles.saveButtonText}>Save</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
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
  listContainer: {
    padding: 16,
    gap: 12,
  },
  budgetItem: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 4,
    elevation: 1,
  },
  budgetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  categoryInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  categoryIconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  categoryName: {
    fontSize: 15,
    fontWeight: '600',
  },
  amountInfo: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  spentText: {
    fontSize: 16,
    fontWeight: 'bold',
  },
  limitText: {
    fontSize: 12,
    marginLeft: 2,
  },
  progressContainer: {
    marginTop: 12,
  },
  progressBarBg: {
    height: 8,
    borderRadius: 4,
    overflow: 'hidden',
    marginBottom: 6,
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 4,
  },
  progressTextRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  remainingText: {
    fontSize: 11,
    fontWeight: '500',
  },
  percentageText: {
    fontSize: 11,
    fontWeight: 'bold',
  },
  noBudgetText: {
    fontSize: 12,
    fontStyle: 'italic',
    marginTop: 10,
    textAlign: 'right',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  modalCard: {
    width: '100%',
    borderRadius: 16,
    borderWidth: 1,
    padding: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 16,
    elevation: 10,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 8,
  },
  modalSubtitle: {
    fontSize: 14,
    marginBottom: 20,
    lineHeight: 18,
  },
  amountInputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 2,
    paddingBottom: 4,
    marginBottom: 24,
  },
  currencySymbol: {
    fontSize: 28,
    fontWeight: '600',
    marginRight: 6,
  },
  amountInput: {
    flex: 1,
    fontSize: 32,
    fontWeight: 'bold',
    height: 48,
  },
  modalButtonContainer: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
  },
  modalButton: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
    marginLeft: 12,
    justifyContent: 'center',
    alignItems: 'center',
    minWidth: 80,
  },
  cancelButton: {
    borderWidth: 1,
  },
  cancelButtonText: {
    fontWeight: 'bold',
  },
  saveButtonText: {
    color: '#FFFFFF',
    fontWeight: 'bold',
  },
});
