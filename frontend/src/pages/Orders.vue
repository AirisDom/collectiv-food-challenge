<template>
    <div>
        <header class="mx-auto max-w-6xl px-6 pt-8">
            <h1 class="text-2xl font-bold">Collectiv Orders</h1>
            <p class="mt-1 text-gray-500">Create an order and browse everything currently accepted by the API.</p>
        </header>

        <main class="mx-auto grid max-w-6xl items-start gap-8 px-6 pb-12 pt-4 lg:grid-cols-[minmax(340px,420px)_1fr]">
            <section aria-labelledby="create-heading">
                <h2 id="create-heading" class="mb-3 mt-2 text-lg font-semibold">New order</h2>
                <p v-if="productsError"
                   class="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                    {{ productsError }} — is the backend running on port 3000?
                </p>
                <order-form v-else
                    :products="products"
                    :next-id="nextId"
                    @created="refreshOrders"
                ></order-form>
            </section>

            <section aria-labelledby="orders-heading">
                <h2 id="orders-heading" class="mb-3 mt-2 text-lg font-semibold">Orders</h2>
                <order-list
                    :orders="orders"
                    :rejected="rejectedOrders"
                    :loading="loadingOrders"
                    :error="ordersError"
                    @refresh="refreshOrders"
                ></order-list>
            </section>
        </main>
    </div>
</template>
<script lang="ts">
import { defineComponent } from "vue";
import OrderForm from "../components/OrderForm.vue";
import OrderList from "../components/OrderList.vue";
import { getOrders, getProducts, getRejectedOrders } from "../api";
import type { Order, Product, RejectedOrder } from "../types";

export default defineComponent({
    name: 'Orders',
    components: {
        OrderForm,
        OrderList,
    },
    data() {
        return {
            orders: [] as Order[],
            rejectedOrders: [] as RejectedOrder[],
            products: [] as Product[],
            ordersError: '',
            productsError: '',
            loadingOrders: false,
        };
    },
    computed: {
        // The API validates ids and rejects duplicates, so the form proposes
        // the next free one instead of asking the user to invent it. Rejected
        // dataset ids are skipped too so the "All orders" view never shows the
        // same id twice.
        nextId(): number {
            const ids = [
                ...this.orders.map((o) => o.id),
                ...this.rejectedOrders.map((r) => r.order.id),
            ].filter((id): id is number => typeof id === 'number');
            return ids.length === 0 ? 1 : Math.max(...ids) + 1;
        },
    },
    mounted() {
        this.refreshOrders();
        this.loadProducts();
    },
    methods: {
        async refreshOrders(): Promise<void> {
            this.loadingOrders = true;
            this.ordersError = '';
            try {
                const [orders, rejectedOrders] = await Promise.all([getOrders(), getRejectedOrders()]);
                this.orders = orders;
                this.rejectedOrders = rejectedOrders;
            } catch (err) {
                this.ordersError = err instanceof Error ? err.message : 'Failed to load orders.';
            } finally {
                this.loadingOrders = false;
            }
        },
        async loadProducts(): Promise<void> {
            this.productsError = '';
            try {
                this.products = await getProducts();
            } catch (err) {
                this.productsError = err instanceof Error ? err.message : 'Failed to load products.';
            }
        },
    },
});
</script>
