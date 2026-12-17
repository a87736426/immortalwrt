'use strict';
'require view';
'require rpc';
'require poll';
'require ui';

const callStatus = rpc.declare({
	object: 'm28c.fan',
	method: 'status',
	expect: { '': {} }
});

const callSetLevel = rpc.declare({
	object: 'm28c.fan',
	method: 'set_level',
	params: [ 'level' ],
	expect: { '': {} }
});

const callSetAuto = rpc.declare({
	object: 'm28c.fan',
	method: 'set_auto',
	expect: { '': {} }
});

return view.extend({
	load() {
		return callStatus().catch(() => null);
	},

	render(status) {
		const temperature = E('td', { 'class': 'td' });
		const pwm = E('td', { 'class': 'td' });
		const stage = E('td', { 'class': 'td' });
		const mode = E('td', { 'class': 'td' });
		const hint = E('p', { 'class': 'alert-message warning', 'role': 'status' }, '风扇状态暂时无法读取，请确认 kmod-hwmon-pwmfan 已加载。');

		const stageLabels = [ '0 档（停转）', '1 档', '2 档', '3 档', '4 档（全速）' ];

		function update(s) {
			hint.hidden = s != null;
			temperature.textContent = Number.isFinite(s?.temperature)
				? `${(s.temperature / 1000).toFixed(1)} °C` : '暂不可读';
			pwm.textContent = Number.isInteger(s?.pwm)
				? `${s.pwm} / 255（${Math.round(s.pwm * 100 / 255)}%）` : '暂不可读';
			stage.textContent = Number.isInteger(s?.stage) && s.stage >= 0 && s.stage < stageLabels.length
				? stageLabels[s.stage]
				: (Number.isInteger(s?.pwm) ? '未匹配档位' : '暂不可读');
			const m = s?.mode;
			mode.textContent = m === 'disabled' ? '手动调速' : (m === 'enabled' ? '自动温控' : '未知');
		}

		function refresh() {
			return callStatus().then(update, () => update(null));
		}

		function act(promise) {
			return promise.then(() => refresh()).catch((e) => ui.showModal(null, E('p', {}, String(e))));
		}

		const levelButtons = stageLabels.map((label, i) =>
			E('button', {
				'class': 'btn cbi-button',
				'click': () => act(callSetLevel(i))
			}, label)
		);
		const autoButton = E('button', {
			'class': 'btn cbi-button cbi-button-positive',
			'click': () => act(callSetAuto())
		}, '恢复自动温控');

		update(status);
		poll.add(refresh, 2);

		return E('div', {}, [
			E('h2', {}, '风扇状态与调速'),
			hint,
			E('table', { 'class': 'table' }, {}, [
				E('tr', { 'class': 'tr' }, {}, [ E('td', { 'class': 'td' }, 'SoC 温度'), temperature ]),
				E('tr', { 'class': 'tr' }, {}, [ E('td', { 'class': 'td' }, 'PWM 占空比'), pwm ]),
				E('tr', { 'class': 'tr' }, {}, [ E('td', { 'class': 'td' }, '当前档位'), stage ]),
				E('tr', { 'class': 'tr' }, {}, [ E('td', { 'class': 'td' }, '控制模式'), mode ])
			]),
			E('h3', {}, '手动调速'),
			E('p', {}, '选择档位会切换到手动模式（暂停内核温控）；恢复自动温控后由温度曲线接管。手动设置重启后不保留。'),
			E('div', { 'class': 'btn-group' }, [].concat(levelButtons, [ autoButton ]))
		]);
	},

	handleSaveApply: null,
	handleSave: null,
	handleReset: null
});
