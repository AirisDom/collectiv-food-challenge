<template>
    <div class="min-h-screen bg-gray-100 text-gray-900">
        <orders></orders>
    </div>
</template>
<script lang="ts">
import { defineComponent } from "vue";
import Orders from "./pages/Orders.vue";

export default defineComponent({
    name: 'App',
    components: {
        Orders,
    },
});
</script>
