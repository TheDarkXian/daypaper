<script setup lang="ts">
import { ref } from 'vue';
import { LayoutTemplate, X } from 'lucide-vue-next';
import { templates } from '../../domain/templates';
import type { TemplateDefinition, TemplateInsertMode } from '../../domain/models';

const emit = defineEmits<{ select: [template: TemplateDefinition, mode: TemplateInsertMode] }>();
const open = ref(false); const mode = ref<TemplateInsertMode>('append');
function choose(template: TemplateDefinition) {
  if (template.id === 'blank' && mode.value === 'append') return;
  emit('select', template, mode.value); open.value = false;
}
</script>
<template>
  <button class="tool-button" @click="open = true"><LayoutTemplate :size="18" />模板</button>
  <div v-if="open" class="modal-backdrop" @click.self="open = false">
    <section class="modal" role="dialog" aria-modal="true" aria-label="插入模板">
      <header><div><small>QUICK START</small><h2>使用模板</h2></div><button class="icon-button" title="关闭模板" @click="open=false"><X /></button></header>
      <p>选择模板内容如何应用到当前纸张。</p>
      <div class="template-mode" role="group" aria-label="模板应用方式">
        <button :class="{ active: mode === 'append' }" @click="mode='append'">追加内容</button>
        <button :class="{ active: mode === 'replace' }" @click="mode='replace'">替换当前内容</button>
      </div>
      <div class="template-grid">
        <button v-for="item in templates" :key="item.id" :disabled="item.id === 'blank' && mode === 'append'" @click="choose(item)">
          <span>{{ item.name }}</span><small>{{ item.description }}</small><em v-if="item.todos.length">含 {{ item.todos.length }} 项待办</em>
        </button>
      </div>
      <p v-if="mode === 'replace'" class="template-warning">替换会覆盖当前正文和待办，请确认后再选择模板。</p>
    </section>
  </div>
</template>

