/* ===== storage helpers ===== */
    const el = id => document.getElementById(id);
    const todayISO = () => new Date().toISOString().split('T')[0];

    function getTasks(){ return JSON.parse(localStorage.getItem('sg_tasks') || '[]'); }
    function saveTasks(arr){ localStorage.setItem('sg_tasks', JSON.stringify(arr)); }

    /* initialize filter selects with options (localized) */
    (function initFilters(){
      const fS = el('filterStatus');
      fS.innerHTML = '<option value="all">Status: Todos</option>' +
                     '<option value="pending">Pendentes</option>' +
                     '<option value="done">Concluídos</option>' +
                     '<option value="late">Atrasados</option>';

      const fD = el('filterDate');
      fD.innerHTML = '<option value="all">Data: Todas</option>' +
                     '<option value="today">Hoje</option>' +
                     '<option value="overdue">Atrasadas</option>';
    })();

    /* ===== utilities ===== */
    function uid(){ return 't_'+Date.now().toString(36)+'_'+Math.random().toString(36).slice(2,8); }
    function formatBR(iso){ if(!iso) return ''; const [y,m,d]=iso.split('-'); return `${d}/${m}/${y}`; }

    /* ===== rendering ===== */
    function load(){
      const tasks = getTasks();
      const status = el('filterStatus').value || 'all';
      const dateFilter = el('filterDate').value || 'all';
      const sortBy = (el('sortBy')?.value) || 'created';

      // filtering
      let visible = tasks.filter(t => {
        if(status==='pending' && t.done) return false;
        if(status==='done' && !t.done) return false;
        if(status==='late' && !t.late) return false;

        const today = todayISO();
        if(dateFilter==='today' && t.date !== today) return false;
        if(dateFilter==='overdue' && t.date >= today) return false;

        return true;
      });

      // sorting
      visible.sort((a,b)=>{
        if(sortBy==='created') return b.createdAt - a.createdAt;
      
        return 0;
      });

      // render
      const list = el('taskList');
      list.innerHTML = '';
      visible.forEach(t => list.appendChild(renderCard(t)));

      // summary
      const visibleUTC = visible.reduce((s,x)=> s + (Number(x.utc)||0), 0);
      el('visibleCount').textContent = visible.length;
      el('visibleUTC').textContent = visibleUTC;
      el('visibleH').textContent = (visibleUTC * 0.5) + 'h';
    }

    function renderCard(task){
      const card = document.createElement('div');
      card.className = 'card' + (task.late ? ' late' : '');


      /* left area */
      const left = document.createElement('div');
      left.className = 'card-left';

      // checkbox (custom) - clickable
      const chk = document.createElement('button');
      chk.className = 'chk' + (task.done ? ' checked' : '');
      chk.title = task.done ? 'Desmarcar' : 'Marcar como feito';
      chk.setAttribute('aria-pressed', task.done ? 'true' : 'false');
      chk.onclick = () => { toggleDone(task.id); };

      // svg
      chk.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">
        <rect class="box" x="3" y="3" width="18" height="18" rx="6"></rect>
        <path class="tick" d="M7 12.5 L10 15.5 L17 8.5" stroke-linecap="round" stroke-linejoin="round"></path>
      </svg>`;

      // title editable (input)
      const titleWrap = document.createElement('div');
      titleWrap.style.minWidth = '0';
      titleWrap.style.flex = '1';

      const titleInput = document.createElement('input');
      titleInput.className = 'title-input';
      titleInput.value = task.title || '';
      titleInput.title = 'Editar título';
      titleInput.onchange = (e) => updateField(task.id, 'title', e.target.value);
      titleInput.onblur = (e) => updateField(task.id, 'title', e.target.value);
      titleInput.placeholder = 'Sem título';
      titleInput.style.width = '100%';

      if(task.done) titleInput.classList.add('done');

      // meta (utc + date)
      const meta = document.createElement('div');
      meta.className = 'meta';

      const badge = document.createElement('div');
      badge.className = 'badge';
      badge.textContent = `${task.utc || 0} UTC • ${Number(task.utc||0)*0.5}h`;

      // editable date
      const dateInput = document.createElement('input');
      dateInput.type = 'date';
      dateInput.className = 'date-input';
      dateInput.value = task.date || todayISO();
      dateInput.title = 'Editar data';
      dateInput.onchange = (e) => updateField(task.id, 'date', e.target.value);

      const dateBox = document.createElement('div');
      dateBox.className = 'date';
      dateBox.textContent = formatBR(task.date);
      // show the input on focus/when editing for clarity: keep dateInput always visible but styled small
      dateInput.style.background = 'transparent';
      dateInput.style.border = 'none';
      dateInput.style.color = '#9fb4d4';
      dateInput.style.fontSize = '13px';
      dateInput.style.padding = '6px';
      dateInput.style.borderRadius = '8px';
      dateInput.style.minWidth = '120px';
      dateInput.style.maxWidth = '140px';

      // append
      titleWrap.appendChild(titleInput);
      meta.appendChild(badge);
      meta.appendChild(dateInput);

      left.appendChild(chk);
      left.appendChild(titleWrap);
      left.appendChild(meta);

      /* right area with actions */
      const right = document.createElement('div');
      right.className = 'card-right';

      // mark late
      const lateBtn = document.createElement('button');
      lateBtn.className = 'icon-btn';
      lateBtn.title = 'Marcar/Desmarcar atraso';
      lateBtn.innerHTML = '⚠';
      lateBtn.onclick = () => toggleLate(task.id);

      // delete
      const del = document.createElement('button');
      del.className = 'icon-btn icon-danger';
      del.title = 'Remover tarefa';
      del.innerHTML = '🗑';
      del.onclick = () => removeTask(task.id);

      // move up/down placeholders (could be extended)
      const moveBtn = document.createElement('button');
      moveBtn.className = 'icon-btn';
      moveBtn.title = 'Duplicar';
      moveBtn.innerHTML = '⎘';
      moveBtn.onclick = () => duplicateTask(task.id);

      right.appendChild(moveBtn);
      right.appendChild(lateBtn);
      right.appendChild(del);

      card.appendChild(left);
      card.appendChild(right);
      return card;
    }

    /* ===== actions ===== */
    function addTask(){
      const title = el('title').value.trim();
      const utc = Number(el('utc').value) || 0;
      if(!title) {
        // subtle shake
        el('title').animate([{ transform: 'translateX(-6px)' },{ transform: 'translateX(6px)' },{ transform: 'translateX(0)' }], { duration:240 });
        return;
      }
      const tasks = getTasks();
      const item = {
        id: uid(),
        title,
        utc,
        date: todayISO(),
        done: false,
        late: false,
        createdAt: Date.now()
      };
      tasks.push(item);
      saveTasks(tasks);
      el('title').value=''; el('utc').value='';
      load();
    }

    function updateField(id, field, value){
      const tasks = getTasks();
      const idx = tasks.findIndex(t=>t.id===id);
      if(idx===-1) return;
      if(field==='utc') value = Number(value) || 0;
      tasks[idx][field] = value;
      saveTasks(tasks);
      // minimal re-render for performance
      load();
    }

    function toggleDone(id){
      const tasks = getTasks();
      const i = tasks.findIndex(t=>t.id===id);
      if(i===-1) return;
      tasks[i].done = !tasks[i].done;
      saveTasks(tasks);
      load();
    }

    function toggleLate(id){
      const tasks = getTasks();
      const i = tasks.findIndex(t=>t.id===id);
      if(i===-1) return;
      tasks[i].late = !tasks[i].late;
      saveTasks(tasks);
      load();
    }

    function removeTask(id){
      if(!confirm('Remover esta tarefa?')) return;
      let tasks = getTasks();
      tasks = tasks.filter(t=>t.id!==id);
      saveTasks(tasks);
      load();
    }

    function duplicateTask(id){
      const tasks = getTasks();
      const i = tasks.findIndex(t=>t.id===id);
      if(i===-1) return;
      const base = tasks[i];
      const copy = Object.assign({}, base, { id: uid(), createdAt: Date.now(), title: base.title + ' (cópia)' });
      tasks.push(copy);
      saveTasks(tasks);
      load();
    }

    function clearAll(){
      if(!confirm('Limpar todas as tarefas salvas?')) return;
      localStorage.removeItem('sg_tasks');
      load();
    }

    /* initial seed for first load (optional) */
    (function seedIfEmpty(){
      const t = getTasks();
      if(t.length===0){
        const sample = [
          { id: uid(), title: 'Revisar PR #42', utc: 4, date: todayISO(), done: false, late: false, createdAt: Date.now()-60000 },
          { id: uid(), title: 'Planejar sprint', utc: 2, date: todayISO(), done: false, late: false, createdAt: Date.now()-120000 },
          { id: uid(), title: 'Atualizar docs', utc: 1, date: todayISO(), done: false, late: false, createdAt: Date.now()-360000 }
        ];
        saveTasks(sample);
      }
      load();
    })();

    // keep UI checkbox svg animation in sync when loading
    (function patchAnimationSync(){
      const obs = new MutationObserver(()=> {
        document.querySelectorAll('.chk').forEach(ch => {
          const isChecked = ch.classList.contains('checked');
          const tick = ch.querySelector('.tick');
          if(isChecked){
            tick.style.strokeDashoffset = '0';
            tick.style.opacity = '1';
          } else {
            tick.style.strokeDashoffset = '24';
            tick.style.opacity = '0';
          }
        });
      });
      obs.observe(document.body, { childList:true, subtree:true });
    })();

    // expose updateField helper for date inputs to update properly when changed
    window.updateField = updateField;
    window.toggleDone = toggleDone;
    window.toggleLate = toggleLate;
    window.removeTask = removeTask;
    window.duplicateTask = duplicateTask;
    window.addTask = addTask;
    window.clearAll = clearAll;
    window.load = load;