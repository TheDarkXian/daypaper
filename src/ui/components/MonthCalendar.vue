<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { ChevronLeft, ChevronRight, X } from 'lucide-vue-next';
import type { DateKey } from '../../domain/models';
import { parseDateKey, toLocalDateKey } from '../../domain/date';

const props = defineProps<{ current: DateKey; recorded: DateKey[] }>();
const emit = defineEmits<{ close: []; select: [date: DateKey] }>();
const cursor = ref(parseDateKey(props.current));
watch(() => props.current, value => { cursor.value = parseDateKey(value); });
const title = computed(() => `${cursor.value.getFullYear()}年${cursor.value.getMonth() + 1}月`);
const days = computed(() => {
  const year = cursor.value.getFullYear(); const month = cursor.value.getMonth();
  const mondayOffset = (new Date(year, month, 1).getDay() + 6) % 7;
  const count = new Date(year, month + 1, 0).getDate();
  return [...Array(mondayOffset).fill(null), ...Array.from({ length: count }, (_, i) => toLocalDateKey(new Date(year, month, i + 1, 12)))];
});
function shift(delta: number) { cursor.value = new Date(cursor.value.getFullYear(), cursor.value.getMonth() + delta, 1, 12); }
</script>
<template>
  <div class="modal-backdrop" @click.self="emit('close')">
    <section class="calendar-modal" role="dialog" aria-modal="true" aria-label="选择日期">
      <header><button class="icon-button" title="上个月" @click="shift(-1)"><ChevronLeft /></button><h2>{{ title }}</h2><button class="icon-button" title="下个月" @click="shift(1)"><ChevronRight /></button><button class="icon-button calendar-close" title="关闭日历" @click="emit('close')"><X /></button></header>
      <div class="weekdays"><span v-for="day in ['一','二','三','四','五','六','日']" :key="day">{{ day }}</span></div>
      <div class="calendar-grid">
        <span v-for="(_, index) in days.filter(d => d === null)" :key="`blank-${index}`"></span>
        <button v-for="day in days.filter((d): d is string => d !== null)" :key="day" :class="{ selected: day === current, today: day === toLocalDateKey(), recorded: recorded.includes(day) }" @click="emit('select', day)">{{ Number(day.slice(-2)) }}<i v-if="recorded.includes(day)"></i></button>
      </div>
      <footer><button class="today-button" @click="emit('select', toLocalDateKey())">回到今天</button></footer>
    </section>
  </div>
</template>
