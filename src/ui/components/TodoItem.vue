<script setup lang="ts">
import { Trash2 } from 'lucide-vue-next';
import type { TodoBlock } from '../../domain/models';
defineProps<{ block: TodoBlock }>();
const emit = defineEmits<{ change: []; remove: [] }>();
</script>
<template>
  <div class="todo-row" :class="{ completed: block.metadata.checked }">
    <input v-model="block.metadata.checked" class="check" type="checkbox" aria-label="完成待办" @change="emit('change')" />
    <input v-model="block.content" class="todo-input" placeholder="添加一项待办…" @input="emit('change')" />
    <button class="todo-delete" title="删除待办" @click="emit('remove')"><Trash2 :size="16" /></button>
  </div>
</template>
