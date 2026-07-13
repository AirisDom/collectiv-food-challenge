<template>
    <form class="rounded-xl border border-gray-200 bg-white p-5" novalidate @submit.prevent="submit">
        <div class="mb-4">
            <label class="mb-1 block text-sm font-semibold" for="customerName">Customer name</label>
            <input id="customerName"
                   v-model="form.customerName"
                   type="text"
                   placeholder="e.g. Northside Kitchen"
                   :class="inputClass"/>
        </div>

        <div class="mb-4">
            <label class="mb-1 block text-sm font-semibold" for="addressLine1">Address line 1</label>
            <input id="addressLine1" v-model="form.addressLine1" type="text" :class="inputClass"/>
        </div>

        <div class="mb-4 grid grid-cols-2 gap-3">
            <div>
                <label class="mb-1 block text-sm font-semibold" for="city">City</label>
                <input id="city" v-model="form.city" type="text" :class="inputClass"/>
            </div>
            <div>
                <label class="mb-1 block text-sm font-semibold" for="postcode">Postcode</label>
                <input id="postcode" v-model="form.postcode" type="text" :class="inputClass"/>
            </div>
        </div>

        <div class="mb-4">
            <label class="mb-1 block text-sm font-semibold" for="deliveryDate">Delivery date</label>
            <input id="deliveryDate"
                   v-model="form.deliveryDate"
                   type="date"
                   :min="minDate"
                   :class="inputClass"/>
        </div>

        <fieldset class="mb-4 rounded-lg border border-gray-200 p-3">
            <legend class="px-1 text-sm font-semibold">Items</legend>
            <div v-for="(item, index) in form.items"
                 :key="index"
                 class="mb-2 grid grid-cols-[1fr_80px_32px] gap-2">
                <select v-model="item.productSku"
                        :class="[inputClass, 'min-w-0']"
                        :aria-label="`Item ${index + 1} product`">
                    <option value="" disabled>Choose a product…</option>
                    <option v-for="product in products" :key="product.sku" :value="product.sku">
                        {{ product.name }}
                    </option>
                </select>
                <input v-model.number="item.quantity"
                       type="number"
                       min="1"
                       step="1"
                       :class="inputClass"
                       :aria-label="`Item ${index + 1} quantity`"/>
                <button type="button"
                        class="rounded-md text-gray-400 hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-40"
                        :disabled="form.items.length === 1"
                        aria-label="Remove item"
                        @click="removeItem(index)">
                    ✕
                </button>
            </div>
            <button type="button"
                    class="rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm hover:border-green-700 hover:text-green-700"
                    @click="addItem">
                Add item
            </button>
        </fieldset>

        <ul v-if="errors.length"
            class="mb-4 list-disc rounded-md border border-red-200 bg-red-50 py-2 pl-7 pr-3 text-sm text-red-700">
            <li v-for="error in errors" :key="error">{{ error }}</li>
        </ul>

        <div v-if="serverReasons.length"
             class="mb-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
            <p>The API rejected this order:</p>
            <ul class="mt-1 list-disc pl-5">
                <li v-for="reason in serverReasons" :key="reason">{{ reason }}</li>
            </ul>
        </div>

        <p v-if="successMessage"
           class="mb-4 rounded-md border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-700">
            {{ successMessage }}
        </p>

        <button type="submit"
                class="w-full rounded-md bg-green-700 py-2.5 text-sm font-semibold text-white hover:bg-green-800 disabled:cursor-not-allowed disabled:opacity-55"
                :disabled="submitting">
            {{ submitting ? "Creating…" : "Create order" }}
        </button>
    </form>
</template>
<script lang="ts">
import { defineComponent, type PropType } from "vue";
import { createOrder } from "../api";
import type { Order, Product } from "../types";

// Same format-level UK postcode check as backend/src/validation.ts
// (outward code like AL1 / AL10 / SW1A, inward code digit + two letters).
const UK_POSTCODE_PATTERN = /^[A-Z]{1,2}\d[A-Z\d]? ?\d[A-Z]{2}$/i;

// The native number input can briefly hold "" while being edited, so
// validation checks typeof rather than trusting the annotation.
interface ItemDraft {
    productSku: string;
    quantity: number | null;
}

export default defineComponent({
    name: 'OrderForm',
    data() {
        return {
            form: {
                customerName: '',
                addressLine1: '',
                city: '',
                postcode: '',
                deliveryDate: '', // YYYY-MM-DD from the native date input
                items: [{ productSku: '', quantity: 1 }] as ItemDraft[],
            },
            errors: [] as string[], // client-side validation messages
            serverReasons: [] as string[], // rejections returned by the API
            successMessage: '',
            submitting: false,
            // Shared look for all text/select controls.
            inputClass: 'w-full rounded-md border border-gray-300 bg-white px-2.5 py-2 text-sm focus-visible:outline-2 focus-visible:outline-green-700',
        };
    },
    props: {
        products: {
            type: Array as PropType<Product[]>,
            default: () => [],
        },
        nextId: {
            type: Number,
            default: 1,
        },
    },
    emits: ['created'],
    computed: {
        // New orders can only be delivered from tomorrow onwards; the API
        // enforces the same rule on POST. (The dataset itself may contain
        // past dates - that's history ingestion, not creation.)
        minDate(): string {
            const d = new Date();
            d.setDate(d.getDate() + 1);
            const pad = (n: number) => String(n).padStart(2, '0');
            return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
        },
    },
    methods: {
        // YYYY-MM-DD (input) -> DD/MM/YYYY (dataset/API format)
        toApiDate(value: string): string {
            const [year, month, day] = value.split('-');
            return `${day}/${month}/${year}`;
        },
        addItem(): void {
            this.form.items.push({ productSku: '', quantity: 1 });
        },
        removeItem(index: number): void {
            this.form.items.splice(index, 1);
        },
        // Mirrors backend/src/validation.ts so users get instant feedback, but
        // the API remains the source of truth (its rejection reasons are shown
        // as-is).
        validate(): string[] {
            const found: string[] = [];
            if (this.form.customerName.trim() === '') found.push('Customer name is required.');
            if (this.form.addressLine1.trim() === '') found.push('Address line 1 is required.');
            if (this.form.city.trim() === '') found.push('City is required.');

            const postcode = this.form.postcode.trim();
            if (postcode === '') {
                found.push('Postcode is required.');
            } else if (!UK_POSTCODE_PATTERN.test(postcode)) {
                found.push('Postcode must be a valid UK postcode (e.g. AL10 8AB).');
            }

            if (this.form.deliveryDate === '') {
                found.push('Delivery date is required.');
            } else if (this.form.deliveryDate < this.minDate) {
                found.push('Delivery date must be tomorrow or later.');
            }

            if (this.form.items.length === 0) found.push('Add at least one item.');
            this.form.items.forEach((item, index) => {
                const label = `Item ${index + 1}`;
                if (item.productSku === '') found.push(`${label}: choose a product.`);
                if (typeof item.quantity !== 'number' || !Number.isInteger(item.quantity) || item.quantity <= 0) {
                    found.push(`${label}: quantity must be a positive whole number.`);
                }
            });
            return found;
        },
        async submit(): Promise<void> {
            this.successMessage = '';
            this.serverReasons = [];
            this.errors = this.validate();
            if (this.errors.length > 0) return;

            const order: Order = {
                id: this.nextId,
                customerName: this.form.customerName.trim(),
                deliveryAddress: {
                    addressLine1: this.form.addressLine1.trim(),
                    city: this.form.city.trim(),
                    postcode: this.form.postcode.trim(),
                },
                deliveryDate: this.toApiDate(this.form.deliveryDate),
                // No prices: the catalogue has none, so orders are created
                // without itemTotal/total (optional in the API).
                items: this.form.items.map((item) => ({
                    productSku: item.productSku,
                    productName: this.products.find((p) => p.sku === item.productSku)?.name ?? '',
                    quantity: item.quantity as number,
                })),
            };

            this.submitting = true;
            try {
                const result = await createOrder(order);
                if (result.ok) {
                    this.successMessage = `Order #${result.order.id} created.`;
                    this.resetForm();
                    this.$emit('created', result.order);
                } else {
                    this.serverReasons = result.reasons;
                }
            } catch (err) {
                this.serverReasons = [err instanceof Error ? err.message : 'Request failed.'];
            } finally {
                this.submitting = false;
            }
        },
        resetForm(): void {
            this.form.customerName = '';
            this.form.addressLine1 = '';
            this.form.city = '';
            this.form.postcode = '';
            this.form.deliveryDate = '';
            this.form.items = [{ productSku: '', quantity: 1 }];
        },
    },
});
</script>
