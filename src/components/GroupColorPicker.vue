<script setup lang="ts">
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { GROUP_COLORS } from '../groupColors'

defineProps<{ color: string }>()
const emit = defineEmits<{ select: [color: string] }>()

const { t } = useI18n()
const visible = ref(false)

function pick(color: string) {
  visible.value = false
  emit('select', color)
}
</script>

<template>
  <el-popover v-model:visible="visible" trigger="click" placement="bottom-start" width="auto">
    <template #reference>
      <button class="group-color-btn" :title="t('group.color')" :aria-label="t('group.color')">
        <span class="group-color-swatch" :style="{ background: color }" />
      </button>
    </template>
    <div class="group-color-grid">
      <button
        v-for="c in GROUP_COLORS"
        :key="c"
        class="group-color-option"
        :class="{ selected: c === color }"
        :style="{ background: c }"
        :aria-label="c"
        :aria-pressed="c === color"
        @click="pick(c)"
      />
    </div>
  </el-popover>
</template>

<style>
.group-color-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  padding: 0;
  border: 1px solid var(--el-border-color);
  border-radius: 4px;
  background: var(--el-fill-color-blank);
  cursor: pointer;
}
.group-color-btn:hover { border-color: var(--el-text-color-secondary); }
.group-color-swatch { width: 16px; height: 16px; border-radius: 3px; }
.group-color-grid { display: grid; grid-template-columns: repeat(6, 24px); gap: 8px; }
.group-color-option { width: 24px; height: 24px; padding: 0; border: 0; border-radius: 4px; cursor: pointer; }
.group-color-option:hover { opacity: 0.8; }
.group-color-option.selected { outline: 2px solid var(--el-text-color-primary); outline-offset: 2px; }
</style>
