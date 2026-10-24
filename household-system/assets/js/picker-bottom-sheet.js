/**
 * Mobile Bottom Sheet Picker Drawer
 * Provides an app-like (GCash/Shopee style) bottom drawer for select-or-type fields.
 */
(function () {
  'use strict';

  function ensurePickerModal() {
    let modalEl = document.getElementById('mobilePickerModal');
    if (modalEl) return modalEl;

    const modalHtml = `
<div class="modal fade picker-modal-sheet" id="mobilePickerModal" tabindex="-1" aria-labelledby="mobilePickerTitle" aria-hidden="true">
  <div class="modal-dialog modal-dialog-bottom">
    <div class="modal-content">
      <div class="picker-drag-handle" aria-hidden="true"></div>
      <div class="picker-header">
        <h5 class="picker-title" id="mobilePickerTitle">Select Option</h5>
        <button type="button" class="btn-close picker-close-btn" data-bs-dismiss="modal" aria-label="Close"></button>
      </div>
      <div class="picker-search-bar">
        <div class="picker-search-inner">
          <i class="bi bi-search picker-search-icon" aria-hidden="true"></i>
          <input type="text" class="form-control picker-search-input" id="mobilePickerSearch" placeholder="Search or type custom..." autocomplete="off">
          <button type="button" class="btn btn-sm picker-search-clear d-none" id="mobilePickerClearSearch" aria-label="Clear search">
            <i class="bi bi-x-circle-fill"></i>
          </button>
        </div>
      </div>
      <div class="picker-body" id="mobilePickerBody">
        <button type="button" class="picker-item picker-custom-item d-none" id="mobilePickerCustomBtn">
          <div class="picker-item-main">
            <div class="picker-item-icon-wrap"><i class="bi bi-plus-circle-fill"></i></div>
            <div class="picker-item-label">
              <span class="picker-custom-label-prefix">Use: </span>
              <strong class="picker-custom-val-text" id="mobilePickerCustomText"></strong>
            </div>
          </div>
          <i class="bi bi-arrow-right-short picker-custom-arrow" aria-hidden="true"></i>
        </button>
        <div class="picker-list" id="mobilePickerList"></div>
        <div class="picker-empty-state d-none" id="mobilePickerEmpty">No matching options found.</div>
      </div>
    </div>
  </div>
</div>`;
    document.body.insertAdjacentHTML('beforeend', modalHtml);
    return document.getElementById('mobilePickerModal');
  }

  function initPicker() {
    const modalEl = ensurePickerModal();
    if (!modalEl || typeof bootstrap === 'undefined' || !bootstrap.Modal) return;

    const modal = bootstrap.Modal.getOrCreateInstance(modalEl);
    const titleEl = document.getElementById('mobilePickerTitle');
    const searchBarEl = modalEl.querySelector('.picker-search-bar');
    const searchInput = document.getElementById('mobilePickerSearch');
    const clearSearchBtn = document.getElementById('mobilePickerClearSearch');
    const customBtn = document.getElementById('mobilePickerCustomBtn');
    const customText = document.getElementById('mobilePickerCustomText');
    const listEl = document.getElementById('mobilePickerList');
    const emptyEl = document.getElementById('mobilePickerEmpty');

    let activeInput = null;
    let currentOptions = [];

    function isSearchAndCustomDisabledFor(input) {
      if (!input) return false;
      if (input.getAttribute('data-picker-search') === 'false') return true;
      if (input.getAttribute('data-picker-custom') === 'false') return true;
      const name = (input.getAttribute('name') || '').toLowerCase();
      const id = (input.id || '').toLowerCase();
      const noSearchFields = [
        'relation_to_head',
        'work_type',
        'employment_status',
        'education',
        'head_education',
        'extension_name',
        'civil_status',
        'sex',
        'gender',
        'religion',
        'zone',
        'blood_type',
        'school_type',
        'dropout',
        'osy',
        'currently_studying',
        'four_ps',
        '4ps',
        'senior',
        'solo_parent',
        'pwd',
        'ip',
        'voter',
        'electricity',
        'internet',
        'ownership',
        'house_ownership',
        'house_type',
        'reason',
        'hvdeletememberreasonselect',
        'deletememberreasonselect',
        'hv_delete_member_reason',
        'delete_member_reason'
      ];
      return noSearchFields.includes(name) || noSearchFields.includes(id);
    }

    function escapeHtml(str) {
      return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
    }

    function openPickerFor(input) {
      activeInput = input;
      const datalistId = input.getAttribute ? input.getAttribute('list') : null;
      const datalist = datalistId ? document.getElementById(datalistId) : null;
      const isSelect = input && input.tagName && input.tagName.toLowerCase() === 'select';

      currentOptions = [];
      if (isSelect) {
        const optionEls = input.querySelectorAll('option');
        optionEls.forEach((opt) => {
          if (opt.disabled && !opt.value) return; // skip placeholder option
          const label = (opt.textContent || opt.value || '').trim();
          const val = opt.value !== undefined ? opt.value : label;
          if (label) {
            currentOptions.push({
              value: val,
              label: label
            });
          }
        });
      } else if (datalist) {
        const optionEls = datalist.querySelectorAll('option');
        optionEls.forEach((opt) => {
          const val = (opt.value || opt.textContent || '').trim();
          if (val && val.toLowerCase() !== 'select' && !currentOptions.some((o) => (typeof o === 'string' ? o : o.value) === val)) {
            currentOptions.push({
              value: val,
              label: val
            });
          }
        });
      }

      let labelText = input.getAttribute('data-picker-title');
      if (!labelText && input.id) {
        const forLabel = document.querySelector(`label[for="${input.id}"]`);
        if (forLabel) {
          labelText = forLabel.textContent.replace('*', '').trim();
        }
      }
      if (!labelText) {
        const container = input.closest('.col-md-3, .col-md-4, .col-lg-3, .col-md-12, .col-md-6, .mb-3, .col-12, div');
        labelText = container ? container.querySelector('label')?.textContent.replace('*', '').trim() : '';
      }
      labelText = labelText || 'Select Option';

      if (titleEl) titleEl.textContent = labelText;

      const disableSearchAndCustom = isSearchAndCustomDisabledFor(input);
      if (searchBarEl) {
        searchBarEl.classList.toggle('d-none', disableSearchAndCustom);
      }

      if (searchInput) {
        searchInput.value = '';
      }
      if (clearSearchBtn) clearSearchBtn.classList.add('d-none');
      if (customBtn) customBtn.classList.add('d-none');

      renderList('');
      modal.show();
    }

    modalEl.addEventListener('show.bs.modal', () => {
      const openModals = document.querySelectorAll('.modal.show:not(#mobilePickerModal)');
      if (openModals.length > 0) {
        modalEl.style.zIndex = '1085';
        const elevateBackdrops = () => {
          const backdrops = document.querySelectorAll('.modal-backdrop');
          if (backdrops.length > 1) {
            for (let i = 1; i < backdrops.length; i++) {
              backdrops[i].classList.add('picker-backdrop');
              backdrops[i].style.zIndex = '1080';
            }
          }
        };
        elevateBackdrops();
        window.setTimeout(elevateBackdrops, 20);
        window.setTimeout(elevateBackdrops, 60);
        window.setTimeout(elevateBackdrops, 120);
      } else {
        modalEl.style.zIndex = '';
      }
    });

    modalEl.addEventListener('shown.bs.modal', () => {
      const selected = listEl?.querySelector('.picker-item.is-selected');
      if (selected) {
        selected.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      }
      const disableSearchAndCustom = isSearchAndCustomDisabledFor(activeInput);
      if (window.innerWidth >= 768 && !disableSearchAndCustom) {
        searchInput?.focus();
      }
    });

    modalEl.addEventListener('hidden.bs.modal', () => {
      const openModals = document.querySelectorAll('.modal.show');
      if (openModals.length > 0) {
        document.body.classList.add('modal-open');
      }
    });

    function renderList(query) {
      if (!listEl) return;
      listEl.innerHTML = '';
      const trimmed = query.trim().toLowerCase();
      const rawCurrentVal = (activeInput?.value || '').trim();

      let matchCount = 0;
      let hasExactMatch = false;

      currentOptions.forEach((optItem) => {
        const optVal = typeof optItem === 'object' && optItem !== null ? optItem.value : optItem;
        const optLabel = typeof optItem === 'object' && optItem !== null ? optItem.label : optItem;
        const optLower = String(optLabel).toLowerCase();
        if (trimmed && !optLower.includes(trimmed)) {
          return;
        }
        matchCount++;
        if (optLower === trimmed) {
          hasExactMatch = true;
        }

        const isExtension = (activeInput?.name || activeInput?.id || '').toLowerCase() === 'extension_name';
        const isSelected = (isExtension && !rawCurrentVal && optLower === 'none')
          ? true
          : rawCurrentVal.toLowerCase() === String(optVal).toLowerCase();
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `picker-item${isSelected ? ' is-selected' : ''}`;
        btn.innerHTML = `
          <div class="picker-item-main">
            <span class="option-label">${escapeHtml(optLabel)}</span>
          </div>
          <i class="bi bi-check-lg picker-check" aria-hidden="true"></i>
        `;
        btn.addEventListener('click', () => {
          selectValue(optVal);
        });
        listEl.appendChild(btn);
      });

      if (emptyEl) {
        emptyEl.classList.toggle('d-none', matchCount > 0);
      }

      const disableSearchAndCustom = isSearchAndCustomDisabledFor(activeInput);
      if (!disableSearchAndCustom && query.trim() && !hasExactMatch && customBtn && customText) {
        customText.textContent = query.trim();
        customBtn.classList.remove('d-none');
      } else if (customBtn) {
        customBtn.classList.add('d-none');
      }
    }

    function selectValue(val) {
      if (activeInput) {
        const isExtension = (activeInput.name || activeInput.id || '').toLowerCase() === 'extension_name';
        const finalVal = (isExtension && String(val).toLowerCase() === 'none') ? '' : val;
        activeInput.value = finalVal;
        activeInput.dispatchEvent(new Event('input', { bubbles: true }));
        activeInput.dispatchEvent(new Event('change', { bubbles: true }));
      }
      modal.hide();
    }

    if (customBtn) {
      customBtn.addEventListener('click', () => {
        const val = customText ? customText.textContent.trim() : '';
        if (val) selectValue(val);
      });
    }

    if (searchInput) {
      searchInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          const trimmed = searchInput.value.trim();
          if (!trimmed) return;

          const items = listEl?.querySelectorAll('.picker-item:not(.picker-custom-item)');
          let matched = null;
          if (items) {
            for (let i = 0; i < items.length; i++) {
              const label = items[i].querySelector('.option-label')?.textContent.trim() || '';
              if (label.toLowerCase() === trimmed.toLowerCase()) {
                matched = items[i];
                break;
              }
            }
            if (!matched && items.length > 0) {
              matched = items[0];
            }
          }

          if (matched) {
            matched.click();
          } else if (customBtn && !customBtn.classList.contains('d-none')) {
            customBtn.click();
          }
        }
      });

      searchInput.addEventListener('input', () => {
        const val = searchInput.value;
        if (clearSearchBtn) clearSearchBtn.classList.toggle('d-none', !val);
        renderList(val);
      });
    }

    if (clearSearchBtn) {
      clearSearchBtn.addEventListener('click', () => {
        if (searchInput) {
          searchInput.value = '';
          searchInput.focus();
        }
        clearSearchBtn.classList.add('d-none');
        renderList('');
      });
    }

    function setupInputs() {
      const pickerInputs = document.querySelectorAll(
        'input[list]:not([data-picker="none"]):not([name="citizenship"]):not(#citizenship):not(#head_citizenship), ' +
        'input[name="occupation"], input[name="employment_status"], input[name="work_type"], input[name="relation_to_head"], ' +
        'input[name="ownership"], input[name="house_type"], input[name="toilet"], input[name="water"], input[name="education"], ' +
        'input[name="extension_name"], input[name="civil_status"], input[name="sex"], input[name="religion"], input[name="zone"], input[name="blood_type"], ' +
        'input[name="school_type"], input[name="dropout"], input[name="osy"], input[name="currently_studying"], ' +
        'input[name="4ps"], input[name="four_ps"], input[name="senior"], input[name="solo_parent"], input[name="pwd"], input[name="ip"], input[name="voter"], ' +
        'input[name="electricity"], input[name="internet"], ' +
        'input#occupation, input#employment_status, input#work_type, input#relation_to_head, ' +
        'input#ownership, input#house_type, input#toilet, input#water_source, input#head_education, input#education, ' +
        'input#extension_name, input#civil_status, input#sex, input#religion, input#zone, input#blood_type, ' +
        'input#school_type, input#dropout, input#osy, input#currently_studying, ' +
        'input#four_ps, input#senior, input#solo_parent, input#pwd, input#ip, input#voter, ' +
        'input[data-picker="bottom-sheet"], select[data-picker="bottom-sheet"]'
      );

      pickerInputs.forEach((input) => {
        if (input.getAttribute('data-picker') === 'none' || (input.name || '').toLowerCase() === 'citizenship' || (input.id || '').toLowerCase().includes('citizenship')) return;
        if (input.dataset.pickerBound === 'true') return;
        input.dataset.pickerBound = 'true';

        const isSelect = input.tagName.toLowerCase() === 'select';
        if (isSelect) {
          let lastSelectTriggerTime = 0;
          const handleSelectTrigger = (e) => {
            const now = Date.now();
            if (now - lastSelectTriggerTime < 350) {
              e.preventDefault();
              e.stopPropagation();
              return;
            }
            lastSelectTriggerTime = now;
            e.preventDefault();
            e.stopPropagation();
            input.blur();
            openPickerFor(input);
          };

          input.addEventListener('pointerdown', handleSelectTrigger);
          input.addEventListener('touchstart', handleSelectTrigger, { passive: false });
          input.addEventListener('mousedown', handleSelectTrigger);
          input.addEventListener('click', handleSelectTrigger);
          input.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown') {
              e.preventDefault();
              openPickerFor(input);
            }
          });
          return;
        }

        // Add chevron wrapper if not already wrapped
        if (!input.parentElement.classList.contains('picker-input-wrap')) {
          const wrap = document.createElement('div');
          wrap.className = 'picker-input-wrap';
          input.parentNode.insertBefore(wrap, input);
          wrap.appendChild(input);
          const chevron = document.createElement('i');
          chevron.className = 'bi bi-chevron-down picker-chevron';
          wrap.appendChild(chevron);
        }

        input.setAttribute('autocomplete', 'off');
        input.readOnly = true;

        const handleTrigger = (e) => {
          e.preventDefault();
          input.blur();
          openPickerFor(input);
        };

        input.addEventListener('click', handleTrigger);
        input.addEventListener('focus', handleTrigger);
        input.addEventListener('touchstart', (e) => {
          e.preventDefault();
          input.blur();
          openPickerFor(input);
        }, { passive: false });
      });
    }

    setupInputs();
    window.addEventListener('load', setupInputs);
    window.initPickerInputs = setupInputs;
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initPicker);
  } else {
    initPicker();
  }
})();
