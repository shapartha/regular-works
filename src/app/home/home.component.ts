import { Component, computed, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { GroceryInventoryService, GroceryItem, GroceryStatus } from '../grocery-inventory.service';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [RouterLink, MatButtonModule, MatIconModule],
  templateUrl: './home.component.html',
  styleUrl: './home.component.css',
})
export class HomeComponent implements OnInit {
  readonly groceryItems = signal<GroceryItem[]>([]);
  readonly searchQuery = signal('');
  readonly statusFilter = signal<GroceryStatus | 'all'>('all');
  readonly nameMatchedItems = computed(() => {
    const query = this.searchQuery().trim().toLowerCase();
    return query
      ? this.groceryItems().filter((item) => item.name.toLowerCase().includes(query))
      : this.groceryItems();
  });
  readonly filteredGroceryItems = computed(() => {
    const status = this.statusFilter();
    return status === 'all'
      ? this.nameMatchedItems()
      : this.nameMatchedItems().filter((item) => item.status === status);
  });
  readonly inventoryLoading = signal(true);
  readonly inventoryError = signal('');
  readonly savingItemId = signal<string | null>(null);
  readonly statusLabels: Record<GroceryStatus, string> = {
    available: 'Available',
    'low-or-unavailable': 'Low or Unavailable',
    'need-supply': 'Need Supply',
  };
  readonly statusOptions: { value: GroceryStatus | 'all'; label: string }[] = [
    { value: 'all', label: 'All statuses' },
    { value: 'available', label: this.statusLabels.available },
    { value: 'low-or-unavailable', label: this.statusLabels['low-or-unavailable'] },
    { value: 'need-supply', label: this.statusLabels['need-supply'] },
  ];

  constructor(private readonly groceryInventoryService: GroceryInventoryService) {}

  ngOnInit(): void {
    this.groceryInventoryService.getItems().subscribe({
      next: (items) => {
        this.groceryItems.set(items);
        this.inventoryLoading.set(false);
      },
      error: () => {
        this.inventoryError.set('Could not load grocery inventory. Please try again.');
        this.inventoryLoading.set(false);
      },
    });
  }

  updateSearchQuery(event: Event): void {
    if (event.target instanceof HTMLInputElement) {
      this.searchQuery.set(event.target.value);
    }
  }

  updateStatusFilter(event: Event): void {
    const select = event.target;
    if (select instanceof HTMLSelectElement) {
      const option = this.statusOptions.find(({ value }) => value === select.value);
      if (option) {
        this.statusFilter.set(option.value);
      }
    }
  }

  setItemStatus(item: GroceryItem, status: 'available' | 'need-supply'): void {
    if (this.savingItemId() || item.status === status) {
      return;
    }

    this.savingItemId.set(item.id);
    this.inventoryError.set('');
    this.groceryInventoryService.updateItem(item.id, {
      name: item.name,
      quantity: item.quantity,
      status,
    }).subscribe({
      next: (updatedItem) => {
        this.groceryItems.update((items) => items.map((current) => current.id === updatedItem.id ? updatedItem : current));
        this.savingItemId.set(null);
      },
      error: () => {
        this.inventoryError.set(`Could not update ${item.name}. Please try again.`);
        this.savingItemId.set(null);
      },
    });
  }
}
