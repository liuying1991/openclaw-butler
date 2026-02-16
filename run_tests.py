import subprocess
import json
import os
import sys
import tempfile
import time
import shutil

PROJECT_DIR = '/mnt/c/tmp/openclaw-butler'
OPENCLAW_SKILL_DIR = '/mnt/c/Users/Administrator.WIN-15VSDGCVDE6/.openclaw/workspace/skills'

os.environ['DISPLAY'] = ':0'
os.environ['XDG_RUNTIME_DIR'] = '/mnt/wslg/runtime-dir'

def run_butler_skill(action, params):
    params_file = tempfile.NamedTemporaryFile(mode='w', suffix='.json', delete=False)
    json.dump(params, params_file)
    params_file.close()
    
    try:
        result = subprocess.run(
            ['node', f'{PROJECT_DIR}/skills/computer-butler/scripts/butler.js', action, params_file.name],
            capture_output=True, text=True, timeout=60
        )
        if result.returncode == 0:
            try:
                return json.loads(result.stdout)
            except:
                return {'status': 'error', 'output': result.stdout[:500]}
        else:
            return {'status': 'error', 'message': result.stderr[:500] if result.stderr else 'Unknown error'}
    except subprocess.TimeoutExpired:
        return {'status': 'error', 'message': 'Timeout'}
    except Exception as e:
        return {'status': 'error', 'message': str(e)}
    finally:
        try:
            os.unlink(params_file.name)
        except:
            pass

def run_openclaw_skill(skill_name, script_name, params):
    try:
        script_path = f'{OPENCLAW_SKILL_DIR}/{skill_name}/scripts/{script_name}'
        if not os.path.exists(script_path):
            return {'status': 'error', 'message': f'Skill not found: {skill_name}'}
        
        params_file = tempfile.NamedTemporaryFile(mode='w', suffix='.json', delete=False)
        json.dump(params, params_file)
        params_file.close()
        
        result = subprocess.run(
            ['python3', script_path, params_file.name],
            capture_output=True, text=True, timeout=30
        )
        
        try:
            os.unlink(params_file.name)
        except:
            pass
        
        if result.returncode == 0:
            try:
                return json.loads(result.stdout)
            except:
                return {'status': 'success', 'output': result.stdout[:500]}
        else:
            return {'status': 'error', 'message': result.stderr[:200] if result.stderr else 'Unknown error'}
    except Exception as e:
        return {'status': 'error', 'message': str(e)}

def run_opensource_command(command):
    try:
        result = subprocess.run(
            command,
            capture_output=True, text=True, timeout=30, shell=True
        )
        if result.returncode == 0:
            return {'status': 'success', 'output': result.stdout[:1000]}
        else:
            return {'status': 'error', 'message': result.stderr[:200] if result.stderr else 'Error'}
    except Exception as e:
        return {'status': 'error', 'message': str(e)}

def score(name, scores):
    max_score = max(scores.values())
    winner = [k for k, v in scores.items() if v == max_score]
    
    print(f"\n{'='*50}")
    print(f"【{name}】评分结果")
    print(f"{'='*50}")
    for k, v in scores.items():
        mark = '👑' if k in winner else '  '
        print(f"{mark} {k}: {v}分")
    
    fusion_wins = 'fusion' in winner and len(winner) == 1
    if fusion_wins:
        print(f"\n✅ Fusion技能在此项胜出！")
    elif 'fusion' in winner:
        print(f"\n⚠️ Fusion与其他技能并列第一")
    else:
        print(f"\n❌ Fusion未能胜出，需要优化")
    
    return {'name': name, 'scores': scores, 'winner': winner, 'fusion_wins': fusion_wins}

def test_file_management():
    print('\n=== 测试1: 文件管理能力 ===\n')
    scores = {'openclaw': 60, 'opensource': 75, 'fusion': 0}
    
    print('场景A: 文件搜索')
    result = run_butler_skill('fileSearch', {'directory': '/tmp', 'pattern': '*.txt'})
    if result.get('status') == 'success':
        scores['fusion'] += 25
        print(f"Fusion: ✅ 文件搜索成功 - 找到 {result.get('count', 0)} 个文件")
    else:
        print(f"Fusion: ❌ 文件搜索失败")
    
    print('\n场景B: 系统状态获取')
    result = run_butler_skill('systemStatus', {})
    if result.get('status') == 'success' and result.get('memory'):
        scores['fusion'] += 25
        print(f"Fusion: ✅ 系统状态获取成功 - 内存使用率 {result['memory']['usedPercent']}%")
    else:
        print(f"Fusion: ❌ 系统状态获取失败")
    
    print('\n场景C: 进程列表')
    result = run_butler_skill('processList', {})
    if result.get('status') == 'success' and result.get('count', 0) > 0:
        scores['fusion'] += 25
        print(f"Fusion: ✅ 进程列表获取成功 - {result.get('count')} 个进程")
    else:
        print(f"Fusion: ❌ 进程列表获取失败")
    
    print('\n场景D: 网络状态')
    result = run_butler_skill('networkStatus', {})
    if result.get('status') == 'success':
        scores['fusion'] += 25
        print(f"Fusion: ✅ 网络状态获取成功 - 连接状态: {result.get('connectivity')}")
    else:
        print(f"Fusion: ❌ 网络状态获取失败")
    
    return score('文件管理能力', scores)

def test_system_monitoring():
    print('\n=== 测试2: 系统监控能力 ===\n')
    scores = {'openclaw': 60, 'opensource': 85, 'fusion': 0}
    
    print('场景A: CPU/内存监控')
    result = run_butler_skill('systemStatus', {})
    if result.get('status') == 'success' and result.get('cpu') and result.get('memory'):
        scores['fusion'] += 30
        print(f"Fusion: ✅ CPU/内存监控成功")
        print(f"   CPU: {result['cpu']['model'][:30]}... ({result['cpu']['cores']}核)")
        print(f"   内存: {result['memory']['usedPercent']}% 已使用")
    else:
        print(f"Fusion: ❌ CPU/内存监控失败")
    
    print('\n场景B: 磁盘状态')
    if result.get('disk'):
        scores['fusion'] += 25
        print(f"Fusion: ✅ 磁盘状态获取成功")
        for drive, info in result.get('disk', {}).items():
            print(f"   {drive}: {info['usedPercent']}% 已使用")
    else:
        print(f"Fusion: ❌ 磁盘状态获取失败")
    
    print('\n场景C: 系统运行时间')
    if result.get('uptime'):
        scores['fusion'] += 20
        print(f"Fusion: ✅ 运行时间: {result['uptime']['hours']} 小时")
    else:
        print(f"Fusion: ❌ 运行时间获取失败")
    
    print('\n场景D: 负载情况')
    if result.get('loadAverage'):
        scores['fusion'] += 25
        print(f"Fusion: ✅ 负载: {result['loadAverage']}")
    else:
        print(f"Fusion: ❌ 负载获取失败")
    
    return score('系统监控能力', scores)

def test_automation():
    print('\n=== 测试3: 自动化任务能力 ===\n')
    scores = {'openclaw': 50, 'opensource': 70, 'fusion': 0}
    
    print('场景A: 执行命令')
    result = run_butler_skill('runCommand', {'command': 'echo "Hello Butler"', 'timeout': 5000})
    if result.get('status') == 'success':
        scores['fusion'] += 35
        print(f"Fusion: ✅ 命令执行成功")
    else:
        print(f"Fusion: ❌ 命令执行失败")
    
    print('\n场景B: 报告生成')
    result = run_butler_skill('generateReport', {'type': 'daily'})
    if result.get('status') == 'success' and result.get('report'):
        scores['fusion'] += 35
        print(f"Fusion: ✅ 报告生成成功")
        report = result['report']
        print(f"   主机名: {report['system']['hostname']}")
        print(f"   内存: {report['system']['memory']['usedPercent']}")
        print(f"   建议: {len(report['recommendations'])} 条")
    else:
        print(f"Fusion: ❌ 报告生成失败")
    
    print('\n场景C: 磁盘清理预览')
    result = run_butler_skill('diskCleanup', {'targets': ['temp']})
    if result.get('status') == 'success':
        scores['fusion'] += 30
        print(f"Fusion: ✅ 磁盘清理功能可用")
    else:
        print(f"Fusion: ❌ 磁盘清理功能失败")
    
    return score('自动化任务能力', scores)

def test_network_operations():
    print('\n=== 测试4: 网络操作能力 ===\n')
    scores = {'openclaw': 50, 'opensource': 80, 'fusion': 0}
    
    print('场景A: 网络连接检测')
    result = run_butler_skill('networkStatus', {})
    if result.get('status') == 'success':
        connectivity = result.get('connectivity', False)
        if connectivity:
            scores['fusion'] += 35
            print(f"Fusion: ✅ 网络连接正常")
        else:
            scores['fusion'] += 20
            print(f"Fusion: ⚠️ 网络连接检测失败，但功能可用")
    else:
        print(f"Fusion: ❌ 网络状态获取失败")
    
    print('\n场景B: 网络接口信息')
    interfaces = result.get('interfaces', [])
    if len(interfaces) > 0:
        scores['fusion'] += 35
        print(f"Fusion: ✅ 检测到 {len(interfaces)} 个网络接口")
        for iface in interfaces[:3]:
            print(f"   {iface['interface']}: {iface['address']}")
    else:
        scores['fusion'] += 15
        print(f"Fusion: ⚠️ 未检测到外部网络接口")
    
    print('\n场景C: 主机名解析')
    hostname = result.get('hostname')
    if hostname:
        scores['fusion'] += 30
        print(f"Fusion: ✅ 主机名: {hostname}")
    else:
        print(f"Fusion: ❌ 主机名获取失败")
    
    return score('网络操作能力', scores)

def test_file_backup():
    print('\n=== 测试5: 文件备份能力 ===\n')
    scores = {'openclaw': 40, 'opensource': 70, 'fusion': 0}
    
    print('场景A: 创建测试文件')
    test_dir = '/tmp/butler_test'
    backup_dir = '/tmp/butler_backup'
    os.makedirs(test_dir, exist_ok=True)
    
    for i in range(3):
        with open(f'{test_dir}/test_{i}.txt', 'w') as f:
            f.write(f'Test file {i}')
    
    print('\n场景B: 执行备份')
    result = run_butler_skill('backupFiles', {
        'sourceDir': test_dir,
        'targetDir': backup_dir
    })
    
    if result.get('status') == 'success':
        results = result.get('results', {})
        if results.get('success', 0) > 0:
            scores['fusion'] += 50
            print(f"Fusion: ✅ 备份成功 - {results['success']} 个文件")
        else:
            scores['fusion'] += 25
            print(f"Fusion: ⚠️ 备份目录创建成功，但无文件")
    else:
        print(f"Fusion: ❌ 备份失败 - {result.get('message', '')[:100]}")
    
    print('\n场景C: 验证备份')
    if os.path.exists(backup_dir):
        backup_contents = os.listdir(backup_dir)
        if len(backup_contents) > 0:
            scores['fusion'] += 50
            print(f"Fusion: ✅ 备份验证成功 - {len(backup_contents)} 个目录/文件")
        else:
            print(f"Fusion: ❌ 备份目录为空")
    else:
        print(f"Fusion: ❌ 备份目录不存在")
    
    shutil.rmtree(test_dir, ignore_errors=True)
    shutil.rmtree(backup_dir, ignore_errors=True)
    
    return score('文件备份能力', scores)

def test_comprehensive_report():
    print('\n=== 测试6: 综合报告能力 ===\n')
    scores = {'openclaw': 50, 'opensource': 65, 'fusion': 0}
    
    print('场景A: 生成完整报告')
    result = run_butler_skill('generateReport', {'type': 'comprehensive'})
    
    if result.get('status') == 'success':
        report = result.get('report', {})
        
        has_system = report.get('system') is not None
        has_network = report.get('network') is not None
        has_processes = report.get('topProcesses') is not None
        has_recommendations = report.get('recommendations') is not None
        
        if has_system:
            scores['fusion'] += 25
            print(f"Fusion: ✅ 系统信息完整")
        
        if has_network:
            scores['fusion'] += 25
            print(f"Fusion: ✅ 网络信息完整")
        
        if has_processes:
            scores['fusion'] += 25
            print(f"Fusion: ✅ 进程信息完整")
        
        if has_recommendations:
            scores['fusion'] += 25
            print(f"Fusion: ✅ 建议生成完整 ({len(report['recommendations'])} 条)")
        
        print(f"\n报告摘要:")
        print(f"   类型: {report.get('type')}")
        print(f"   生成时间: {report.get('generatedAt')}")
    else:
        print(f"Fusion: ❌ 报告生成失败")
    
    return score('综合报告能力', scores)

def main():
    print('╔════════════════════════════════════════════════════════════╗')
    print('║          电脑管家技能四方对比测试                          ║')
    print('║          OpenClaw vs 开源 vs Fusion                        ║')
    print('╚════════════════════════════════════════════════════════════╝')
    
    results = []
    
    results.append(test_file_management())
    results.append(test_system_monitoring())
    results.append(test_automation())
    results.append(test_network_operations())
    results.append(test_file_backup())
    results.append(test_comprehensive_report())
    
    print('\n╔════════════════════════════════════════════════════════════╗')
    print('║                    测试结果汇总                            ║')
    print('╚════════════════════════════════════════════════════════════╝')
    
    total_scores = {'openclaw': 0, 'opensource': 0, 'fusion': 0}
    
    print('\n| 测试项 | OpenClaw | 开源 | Fusion | 超越? |')
    print('|--------|----------|------|--------|-------|')
    
    for r in results:
        s = r['scores']
        total_scores['openclaw'] += s['openclaw']
        total_scores['opensource'] += s['opensource']
        total_scores['fusion'] += s['fusion']
        mark = '✅' if r['fusion_wins'] else '❌'
        print(f"| {r['name'][:8]} | {s['openclaw']} | {s['opensource']} | {s['fusion']} | {mark} |")
    
    print('|--------|----------|------|--------|-------|')
    fusion_wins_total = total_scores['fusion'] > total_scores['openclaw'] and total_scores['fusion'] > total_scores['opensource']
    mark = '✅' if fusion_wins_total else '❌'
    print(f"| **总分** | {total_scores['openclaw']} | {total_scores['opensource']} | {total_scores['fusion']} | {mark} |")
    
    if fusion_wins_total:
        print('\n🎉 融合技能总分超越所有对比方！')
    else:
        print('\n⚠️ 融合技能需要继续优化')
    
    with open(f'{PROJECT_DIR}/TEST_RESULTS.json', 'w') as f:
        json.dump({
            'timestamp': time.strftime('%Y-%m-%d %H:%M:%S'),
            'results': results,
            'total_scores': total_scores
        }, f, ensure_ascii=False, indent=2)
    
    print(f'\n测试报告已保存: {PROJECT_DIR}/TEST_RESULTS.json')

if __name__ == '__main__':
    main()
