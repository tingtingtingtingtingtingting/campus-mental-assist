<script setup>
import { ref } from 'vue'
defineOptions({ inheritAttrs: false })
const value = defineModel({ type: String })
const visible = ref(false)
</script>

<template>
  <span class="password-field">
    <input v-bind="$attrs" v-model="value" :type="visible ? 'text' : 'password'" />
    <button type="button" :aria-pressed="visible" aria-label="显示密码" @click="visible = !visible">
      {{ visible ? '隐藏' : '显示' }}
    </button>
  </span>
</template>

<style scoped>
.password-field { position: relative; display: block; width: 100%; }
.password-field input { width: 100%; box-sizing: border-box; padding-right: 4rem !important; }
.password-field button { position: absolute; right: .55rem; top: 50%; transform: translateY(-50%); border: 0; border-radius: .45rem; background: #e9f4f2; color: #235e57; padding: .3rem .6rem; cursor: pointer; }
.password-field button:focus-visible { outline: 2px solid #28796e; }
</style>
