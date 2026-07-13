<template>
    <div class="rounded-xl border border-gray-200 bg-white p-5">
        <div class="mb-3 flex flex-wrap items-center justify-between gap-3">
            <p v-if="loading" class="text-sm text-gray-500">Loading orders…</p>
            <p v-else-if="!error" class="text-sm text-gray-500">{{ countLabel }}</p>
            <div class="flex items-center gap-2">
                <div class="flex" role="group" aria-label="Filter orders">
                    <button type="button"
                            class="rounded-l-md border px-3 py-1.5 text-sm"
                            :class="view === 'accepted'
                                ? 'border-green-700 bg-green-700 font-semibold text-white'
                                : 'border-gray-300 bg-white hover:border-green-700 hover:text-green-700'"
                            @click="view = 'accepted'">
                        Accepted
                    </button>
                    <button type="button"
                            class="-ml-px rounded-r-md border px-3 py-1.5 text-sm"
                            :class="view === 'all'
                                ? 'border-green-700 bg-green-700 font-semibold text-white'
                                : 'border-gray-300 bg-white hover:border-green-700 hover:text-green-700'"
                            @click="view = 'all'">
                        All orders
                    </button>
                </div>
                <button type="button"
                        class="rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm hover:border-green-700 hover:text-green-700 disabled:cursor-not-allowed disabled:opacity-55"
                        :disabled="loading"
                        @click="$emit('refresh')">
                    Refresh
                </button>
            </div>
        </div>

        <p v-if="error" class="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
            {{ error }} — is the backend running on port 3000?
        </p>
        <p v-else-if="!loading && rows.length === 0" class="py-6 text-center text-gray-500">
            {{ view === 'all' ? 'No orders yet.' : 'No accepted orders yet.' }}
        </p>

        <div v-else-if="rows.length" class="overflow-x-auto">
            <table class="w-full text-sm">
                <thead>
                    <tr class="border-b border-gray-200">
                        <th class="px-2.5 py-2 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">ID</th>
                        <th class="px-2.5 py-2 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">Customer</th>
                        <th class="px-2.5 py-2 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">Delivery</th>
                        <th class="px-2.5 py-2 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">Items</th>
                        <th class="px-2.5 py-2 text-right text-xs font-semibold uppercase tracking-wide text-gray-500">Total</th>
                    </tr>
                </thead>
                <tbody>
                    <template v-for="(row, index) in rows" :key="`${row.rejected ? 'r' : 'a'}-${row.order.id ?? index}`">
                        <tr :class="row.rejected ? '' : 'border-b border-gray-100 last:border-b-0'">
                            <td class="px-2.5 py-2 align-top">
                                {{ typeof row.order.id === 'number' ? row.order.id : '—' }}
                                <span v-if="row.rejected"
                                      class="mt-1 block w-fit rounded bg-red-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-red-700">
                                    Rejected
                                </span>
                            </td>
                            <td class="px-2.5 py-2 align-top">
                                <div>{{ row.order.customerName || '—' }}</div>
                                <div class="text-gray-500">
                                    {{ row.order.deliveryAddress?.city || '—' }}, {{ row.order.deliveryAddress?.postcode || '—' }}
                                </div>
                            </td>
                            <td class="px-2.5 py-2 align-top whitespace-nowrap">{{ row.order.deliveryDate || '—' }}</td>
                            <td class="px-2.5 py-2 align-top">
                                <ul v-if="row.order.items && row.order.items.length">
                                    <li v-for="(item, itemIndex) in row.order.items" :key="itemIndex">
                                        {{ item.quantity }} × {{ item.productName || item.productSku || '—' }}
                                    </li>
                                </ul>
                                <span v-else class="text-gray-400">—</span>
                            </td>
                            <td class="px-2.5 py-2 text-right align-top whitespace-nowrap">{{ formatTotal(row.order) }}</td>
                        </tr>
                        <tr v-if="row.rejected" class="border-b border-gray-100 last:border-b-0">
                            <td colspan="5" class="bg-red-50/70 px-2.5 py-1.5 text-xs text-red-700">
                                <ul class="list-disc pl-4">
                                    <li v-for="reason in row.reasons" :key="reason">{{ reason }}</li>
                                </ul>
                            </td>
                        </tr>
                    </template>
                </tbody>
            </table>
        </div>
    </div>
</template>
<script lang="ts">
import { defineComponent, type PropType } from "vue";
import type { Order, RejectedOrder } from "../types";

// One display row: an accepted order, or a rejected one with its reasons.
interface OrderRow {
    order: Order;
    rejected: boolean;
    reasons: string[];
}

export default defineComponent({
    name: 'OrderList',
    data() {
        return {
            view: 'accepted' as 'accepted' | 'all',
        };
    },
    props: {
        orders: {
            type: Array as PropType<Order[]>,
            default: () => [],
        },
        rejected: {
            type: Array as PropType<RejectedOrder[]>,
            default: () => [],
        },
        loading: {
            type: Boolean,
            default: false,
        },
        error: {
            type: String,
            default: '',
        },
    },
    emits: ['refresh'],
    computed: {
        rows(): OrderRow[] {
            const accepted: OrderRow[] = this.orders.map((order) => ({
                order,
                rejected: false,
                reasons: [],
            }));
            if (this.view === 'accepted') return accepted;

            const rejected: OrderRow[] = this.rejected.map((r) => ({
                order: r.order,
                rejected: true,
                reasons: r.reasons,
            }));
            return [...accepted, ...rejected].sort((a, b) => this.idOf(a) - this.idOf(b));
        },
        countLabel(): string {
            if (this.view === 'all') {
                return `${this.rows.length} orders (${this.orders.length} accepted, ${this.rejected.length} rejected)`;
            }
            return `${this.orders.length} accepted order${this.orders.length === 1 ? '' : 's'}`;
        },
    },
    methods: {
        // Rejected orders are dirty by definition, so ids and item fields may
        // be missing or malformed - render a dash instead of crashing.
        idOf(row: OrderRow): number {
            return typeof row.order.id === 'number' ? row.order.id : Number.MAX_SAFE_INTEGER;
        },
        // The order's total price. Optional (orders created in the app carry no
        // money) - show a dash rather than "£NaN" when there's no number. Pads
        // to two decimals for tidy money, but never hides extra ones: an
        // over-precise value like 49.861 stays fully visible, since that is
        // exactly why its order was rejected.
        formatTotal(order: Order): string {
            if (typeof order.total !== 'number') return '—';
            const amount = new Intl.NumberFormat('en-GB', {
                minimumFractionDigits: 2,
                maximumFractionDigits: 20,
            }).format(order.total);
            return `£${amount}`;
        },
    },
});
</script>
