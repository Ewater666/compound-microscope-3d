#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""内联 three.min.js 与 js/*.js，产出单文件离线 index.html（根目录，Pages 直接服务）"""
import os, re, sys

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, "src", "index.template.html")
THREE = os.path.join(HERE, "three.min.js")
OUT = os.path.join(HERE, "index.html")
OUT_DIST = os.path.join(HERE, "dist", "index.html")
JS_ORDER = ["01-core.js", "02-model.js", "03-explode.js", "04-operate.js", "05-main.js"]


def main():
    html = open(SRC, encoding="utf-8").read()
    three_src = open(THREE, encoding="utf-8").read()
    three_src = three_src.replace("</script>", "<\\/script>").replace("<!--", "<\\!--")

    pattern = re.compile(r'<script\s+src=["\']\./three\.min\.js["\'][^>]*></script>', re.I)
    if not pattern.search(html):
        sys.exit("未找到 three 脚本标记")
    snippet = "<script>/* three.min.js (inlined) */\n" + three_src + "\n</script>"
    html = pattern.sub(lambda m: snippet, html, count=1)

    parts = []
    for name in JS_ORDER:
        p = os.path.join(HERE, "js", name)
        code = open(p, encoding="utf-8").read()
        code = code.replace("</script>", "<\\/script>")
        parts.append("/* ===== %s ===== */\n" % name + code)
        print("注入 %s (%.1f KB)" % (name, len(code) / 1024))
    scene = "\n\n".join(parts)
    if "__SCENE_JS__" not in html:
        sys.exit("模板缺少 __SCENE_JS__ 占位符")
    html = html.replace("__SCENE_JS__", scene)

    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, "w", encoding="utf-8") as f:
        f.write(html)
    os.makedirs(os.path.dirname(OUT_DIST), exist_ok=True)
    with open(OUT_DIST, "w", encoding="utf-8") as f:
        f.write(html)

    ext = re.findall(r'<script[^>]+src=["\'](https?:|//)', html)
    link = re.findall(r'<link[^>]+href=["\'](https?:|//)', html)
    print("已生成单文件：%s（%.1f KB）" % (OUT, os.path.getsize(OUT) / 1024))
    print("  含 THREE 全局：", "是" if "THREE" in html else "否（异常！）")
    if ext or link:
        print("  !! 仍存在外链：scripts=%d links=%d" % (len(ext), len(link)))
    else:
        print("  外链检查：通过")


if __name__ == "__main__":
    main()
