'use strict';
'require view';
'require rpc';
'require poll';
'require ui';
'require fs';

const callStatus = rpc.declare({
	object: 'm28c.netboard',
	method: 'status',
	expect: { '': {} }
});

function fmtBytes(n) {
	n = Number(n) || 0;
	if (n < 1024) return n + ' B';
	if (n < 1048576) return (n / 1024).toFixed(1) + ' KB';
	if (n < 1073741824) return (n / 1048576).toFixed(1) + ' MB';
	return (n / 1073741824).toFixed(2) + ' GB';
}

function fmtRate(bps) {
	bps = Number(bps) || 0;
	if (bps < 1024) return bps.toFixed(0) + ' B/s';
	if (bps < 1048576) return (bps / 1024).toFixed(1) + ' KB/s';
	return (bps / 1048576).toFixed(2) + ' MB/s';
}

return view.extend({
	load() {
		return Promise.all([
			callStatus().catch(() => null),
			fs.load('/luci-static/resources/luci-lib-chartjs/chart.js').catch(() => null)
		]);
	},

	render(data) {
		const status = data[0];
		const hasChart = !!window.Chart;

		const ifaceBody = E('tbody');
		const connBody = E('tbody');
		const dnsBody = E('tbody');
		const nlbwBody = E('tbody');
		const rxVal = E('strong', {}, '0 B/s');
		const txVal = E('strong', {}, '0 B/s');
		const chartCanvas = E('canvas', { 'width': 720, 'height': 220 });
		const chartWrap = E('div', { 'style': 'max-width:760px;margin:8px 0 18px' }, chartCanvas);

		let chart = null;
		let prev = null;
		let rxHistory = [];
		let txHistory = [];
		const MAX_POINTS = 30;

		function makeChart() {
			if (!hasChart || chart)
				return;
			try {
				chart = new window.Chart(chartCanvas.getContext('2d'), {
					type: 'line',
					data: {
						labels: Array.from({ length: MAX_POINTS }, (_, i) => i),
						datasets: [
							{ label: '下载', data: rxHistory, borderColor: '#2ca02c', backgroundColor: 'rgba(44,160,44,.15)', fill: true, pointRadius: 0, borderWidth: 2 },
							{ label: '上传', data: txHistory, borderColor: '#d62728', backgroundColor: 'rgba(214,39,40,.15)', fill: true, pointRadius: 0, borderWidth: 2 }
						]
					},
					options: {
						responsive: true,
						animation: false,
						scales: {
							y: { beginAtZero: true, ticks: { callback: (v) => fmtRate(v) } },
							x: { display: false }
						},
						plugins: { legend: { display: true } }
					}
				});
			} catch (e) {
				chart = null;
			}
		}

		function sumIfaces(ifaces) {
			let rx = 0, tx = 0;
			(ifaces || []).forEach((it) => {
				rx += Number(it.rx) || 0;
				tx += Number(it.tx) || 0;
			});
			return { rx: rx, tx: tx };
		}

		function update(s) {
			if (!s || s.error) {
				rxVal.textContent = txVal.textContent = '暂不可读';
				return;
			}

			// rate calculation against previous sample
			const now = sumIfaces(s.ifaces);
			let rxRate = 0, txRate = 0;
			if (prev) {
				const dt = 2; // ~2s poll interval
				rxRate = Math.max(0, (now.rx - prev.rx) / dt);
				txRate = Math.max(0, (now.tx - prev.tx) / dt);
			}
			prev = now;
			rxVal.textContent = fmtRate(rxRate);
			txVal.textContent = fmtRate(txRate);

			rxHistory.push(rxRate); txHistory.push(txRate);
			if (rxHistory.length > MAX_POINTS) rxHistory.shift();
			if (txHistory.length > MAX_POINTS) txHistory.shift();
			makeChart();
			if (chart) {
				chart.data.datasets[0].data = rxHistory.slice();
				chart.data.datasets[1].data = txHistory.slice();
				chart.update('none');
			}

			// interface table
			ifaceBody.innerHTML = '';
			(s.ifaces || []).forEach((it) => {
				ifaceBody.appendChild(E('tr', {}, [
					E('td', {}, it.name),
					E('td', {}, fmtBytes(it.rx)),
					E('td', {}, fmtBytes(it.tx))
				]));
			});
			if (!(s.ifaces || []).length)
				ifaceBody.appendChild(E('tr', {}, E('td', { 'colspan': 3 }, '无接口数据')));

			// connection status
			connBody.innerHTML = '';
			const c = s.conntrack || {};
			[
				[ '活动连接总数', c.total ],
				[ 'TCP 已建立', c.tcp_established ],
				[ 'TCP SYN_SENT', c.tcp_syn_sent ],
				[ 'TCP TIME_WAIT', c.tcp_time_wait ],
				[ 'TCP CLOSE_WAIT', c.tcp_close_wait ],
				[ 'UDP 会话', c.udp ]
			].forEach((row) => connBody.appendChild(E('tr', {}, [
				E('td', {}, row[0]), E('td', {}, String(row[1] ?? 0))
			])));

			// DNS / web records (most recent first)
			dnsBody.innerHTML = '';
			const dns = s.dns || [];
			dns.slice().reverse().forEach((r) => {
				dnsBody.appendChild(E('tr', {}, [
					E('td', {}, r.domain || ''),
					E('td', {}, r.client || '')
				]));
			});
			if (!dns.length)
				dnsBody.appendChild(E('tr', {}, E('td', { 'colspan': 2 }, '暂无记录（需开启 dnsmasq 查询日志）')));

			// nlbwmon per-client daily traffic
			nlbwBody.innerHTML = '';
			let nlbw = s.nlbw;
			let rows = [];
			try {
				if (typeof nlbw === 'string') nlbw = JSON.parse(nlbw);
				if (Array.isArray(nlbw)) rows = nlbw;
				else if (nlbw && Array.isArray(nlbw.records)) rows = nlbw.records;
			} catch (e) { rows = []; }
			rows.slice(0, 50).forEach((r) => {
				const mac = r.mac || r.ip || r.host || '';
				const rx = r.rx_bytes ?? r.rx ?? 0;
				const tx = r.tx_bytes ?? r.tx ?? 0;
				nlbwBody.appendChild(E('tr', {}, [
					E('td', {}, String(mac)),
					E('td', {}, fmtBytes(rx)),
					E('td', {}, fmtBytes(tx))
				]));
			});
			if (!rows.length)
				nlbwBody.appendChild(E('tr', {}, E('td', { 'colspan': 3 }, '暂无数据（nlbwmon 需运行一段时间）')));
		}

		update(status);
		poll.add(() => callStatus().then(update, () => update(null)), 2);

		return E('div', {}, [
			E('h2', {}, '网络看板'),

			E('h3', {}, '实时流量'),
			E('div', { 'class': 'table' }, {}, [
				E('div', { 'class': 'tr' }, {}, [
					E('div', { 'class': 'td' }, '下载速率'), E('div', { 'class': 'td' }, rxVal),
					E('div', { 'class': 'td' }, '上传速率'), E('div', { 'class': 'td' }, txVal)
				])
			]),
			hasChart ? chartWrap : E('p', { 'class': 'alert-message warning' }, '图表库 luci-lib-chartjs 未加载，仅显示数值。'),

			E('h3', {}, '接口累计流量'),
			E('table', { 'class': 'table' }, {}, [
				E('thead', {}, E('tr', {}, [
					E('th', {}, '接口'), E('th', {}, '接收'), E('th', {}, '发送')
				])), ifaceBody
			]),

			E('h3', {}, '连接状态'),
			E('table', { 'class': 'table' }, {}, [ connBody ]),

			E('h3', {}, '上网记录（域名查询）'),
			E('table', { 'class': 'table' }, {}, [
				E('thead', {}, E('tr', {}, [ E('th', {}, '域名'), E('th', {}, '客户端') ])), dnsBody
			]),

			E('h3', {}, '终端每日流量（nlbwmon）'),
			E('table', { 'class': 'table' }, {}, [
				E('thead', {}, E('tr', {}, [
					E('th', {}, '终端'), E('th', {}, '下行'), E('th', {}, '上行')
				])), nlbwBody
			])
		]);
	},

	handleSaveApply: null,
	handleSave: null,
	handleReset: null
});
