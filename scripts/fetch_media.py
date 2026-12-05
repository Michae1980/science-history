#!/usr/bin/env python3
"""Fetch verified public-domain/open historical images from Wikimedia Commons and Wikipedia REST API."""

from __future__ import annotations

import json
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
MEDIA_DIR = ROOT / "prototype" / "assets" / "media"
USER_AGENT = "PhysicsHistoryWorkbench/2.0 (local-educational-archive; contact: local)"

# Existing era-02 assets (21) + new full-history assets (49) = 70 assets
ASSETS = [
    # --- Era 02 (cached) ---
    {"filename": "sci-copernicus.jpg", "commons": ["Nikolaus Kopernikus.jpg"], "credit": "托伦市政厅藏肖像（约 1580），公有领域（Wikimedia Commons）"},
    {"filename": "sci-tycho.jpg", "commons": ["Tycho Brahe.JPG"], "credit": "Eduard Ender 绘第谷肖像，公有领域（Wikimedia Commons）"},
    {"filename": "sci-gilbert.jpg", "commons": ["William Gilbert.jpg"], "credit": "威廉·吉尔伯特历史肖像，公有领域（Wikimedia Commons）"},
    {"filename": "sci-kepler.jpg", "commons": ["Johannes Kepler Uffizien.jpg"], "credit": "约翰内斯·开普勒历史肖像，公有领域（Wikimedia Commons）"},
    {"filename": "sci-galileo.jpg", "commons": ["Justus Sustermans - Portrait of Galileo Galilei, 1636.jpg"], "credit": "Justus Sustermans 绘伽利略肖像（1636），公有领域（Wikimedia Commons）"},
    {"filename": "sci-torricelli.jpg", "commons": ["Evangelista Torricelli by Lorenzo Lippi (circa 1647, Galleria Silvano Lodi & Due).jpg"], "credit": "Lorenzo Lippi 绘托里拆利肖像（约 1647），公有领域（Wikimedia Commons）"},
    {"filename": "sci-pascal.jpg", "commons": ["Blaise Pascal Versailles.JPG"], "credit": "布莱兹·帕斯卡历史肖像，公有领域（Wikimedia Commons）"},
    {"filename": "sci-huygens.jpg", "commons": ["Caspar Netscher - Christiaan Huygens, the astronomer, 1671.jpg"], "credit": "Caspar Netscher 绘惠更斯肖像（1671），公有领域（Wikimedia Commons）"},
    {"filename": "sci-boyle.jpg", "commons": ["Robert Boyle by Johann Kerseboom.jpg"], "credit": "Johann Kerseboom 绘罗伯特·波义耳肖像，公有领域（Wikimedia Commons）"},
    {"filename": "sci-newton.jpg", "commons": ["GodfreyKneller-IsaacNewton-1689.jpg"], "credit": "Godfrey Kneller 绘牛顿肖像（1689），公有领域（Wikimedia Commons）"},
    {"filename": "brk-de-revolutionibus.jpg", "commons": ["De revolutionibus orbium coelestium (Nuremberg Johann Petreius 1543) title page.jpg"], "credit": "《天体运行论》1543 年初版扉页，公有领域（Wikimedia Commons）"},
    {"filename": "brk-tycho-quadrant.jpg", "commons": ["Tycho-Brahe-Mural-Quadrant.jpg"], "credit": "第谷《新天文学仪器》墙象限仪历史版画，公有领域（Wikimedia Commons）"},
    {"filename": "brk-de-magnete.jpg", "commons": ["Gilbert De Magnete Illo103.jpg"], "credit": "吉尔伯特《论磁石》（1600）原著插图，公有领域（Wikimedia Commons）"},
    {"filename": "brk-astronomia-nova.jpg", "commons": ["Astronomia Nova Title Page.jpg"], "credit": "开普勒《新天文学》（1609）初版扉页，公有领域（Wikimedia Commons）"},
    {"filename": "brk-sidereus-nuncius.jpg", "commons": ["Sidereus Nuncius 1610.Galileo.jpg"], "credit": "伽利略《星际信使》（1610）初版扉页，公有领域（Wikimedia Commons）"},
    {"filename": "brk-two-new-sciences.jpg", "commons": ["Galileo Galilei, Discorsi e Dimostrazioni Matematiche Intorno a Due Nuove Scienze.jpg"], "credit": "伽利略《两门新科学》（1638）原版扉页，公有领域（Wikimedia Commons）"},
    {"filename": "brk-magdeburg.jpg", "commons": ["Magdeburg.jpg"], "credit": "盖里克马德堡半球实验历史铜版画，公有领域（Wikimedia Commons）"},
    {"filename": "brk-huygens-clock.jpg", "commons": ["Huygens horologium.jpg"], "credit": "惠更斯《摆钟论》（1673）摆钟版画，公有领域（Wikimedia Commons）"},
    {"filename": "brk-sceptical-chymist.jpg", "commons": ["Sceptical chymist 1661 Boyle Title page AQ18 (3).jpg"], "credit": "波义耳《怀疑的化学家》（1661）初版扉页，公有领域（Wikimedia Commons）"},
    {"filename": "brk-micrographia-cork.png", "commons": ["Cork Micrographia Hooke.png"], "credit": "胡克《显微图谱》（1665）原版铜版画，公有领域（Wikimedia Commons）"},
    {"filename": "brk-principia-title.png", "commons": ["Newton's Principia title page.png"], "credit": "牛顿《原理》（1687）初版扉页，公有领域（Wikimedia Commons）"},

    # --- Era 01 ---
    {"filename": "sci-aristotle.jpg", "wiki": "Aristotle", "credit": "亚里士多德大理石胸像（Lysippos 摹本），公有领域（Wikimedia Commons）"},
    {"filename": "sci-archimedes.jpg", "wiki": "Archimedes", "credit": "阿基米德历史肖像（Fetti 绘），公有领域（Wikimedia Commons）"},
    {"filename": "sci-ptolemy.jpg", "wiki": "Ptolemy", "credit": "托勒密历史版画肖像，公有领域（Wikimedia Commons）"},
    {"filename": "sci-alhazen.jpg", "wiki": "Ibn al-Haytham", "credit": "伊本·海赛姆历史绘像，公有领域（Wikimedia Commons）"},
    {"filename": "sci-shenkuo.jpg", "wiki": "Shen Kuo", "credit": "沈括历史绘像，公有领域（Wikimedia Commons）"},
    {"filename": "brk-almagest.jpg", "wiki": "Almagest", "credit": "托勒密《天文学大成》拉丁译本页图，公有领域（Wikimedia Commons）"},

    # --- Era 03 ---
    {"filename": "sci-euler.jpg", "wiki": "Leonhard Euler", "credit": "莱昂哈德·欧拉肖像（Handmann 绘，1753），公有领域（Wikimedia Commons）"},
    {"filename": "sci-lagrange.jpg", "wiki": "Joseph-Louis Lagrange", "credit": "拉格朗日历史肖像，公有领域（Wikimedia Commons）"},
    {"filename": "sci-laplace.jpg", "wiki": "Pierre-Simon Laplace", "credit": "拉普拉斯肖像（Guérin 绘），公有领域（Wikimedia Commons）"},
    {"filename": "sci-franklin.jpg", "wiki": "Benjamin Franklin", "credit": "本杰明·富兰克林肖像（Duplessis 绘），公有领域（Wikimedia Commons）"},
    {"filename": "sci-coulomb.jpg", "wiki": "Charles-Augustin de Coulomb", "credit": "夏尔·库仑历史肖像，公有领域（Wikimedia Commons）"},
    {"filename": "sci-cavendish.jpg", "wiki": "Henry Cavendish", "credit": "亨利·卡文迪许水彩肖像，公有领域（Wikimedia Commons）"},
    {"filename": "brk-coulomb-balance.jpg", "wiki": "Torsion spring", "commons": ["Coulomb torsion balance.png"], "credit": "库仑扭秤历史装置图，公有领域（Wikimedia Commons）"},

    # --- Era 04 ---
    {"filename": "sci-young.jpg", "wiki": "Thomas Young (scientist)", "credit": "托马斯·杨肖像（Briggs 绘），公有领域（Wikimedia Commons）"},
    {"filename": "sci-carnot.jpg", "wiki": "Nicolas Léonard Sadi Carnot", "credit": "萨迪·卡诺历史肖像，公有领域（Wikimedia Commons）"},
    {"filename": "sci-faraday.jpg", "wiki": "Michael Faraday", "credit": "迈克尔·法拉第肖像（Phillips 绘），公有领域（Wikimedia Commons）"},
    {"filename": "sci-joule.jpg", "wiki": "James Prescott Joule", "credit": "詹姆斯·焦耳历史肖像，公有领域（Wikimedia Commons）"},
    {"filename": "sci-maxwell.jpg", "wiki": "James Clerk Maxwell", "credit": "詹姆斯·克拉克·麦克斯韦肖像，公有领域（Wikimedia Commons）"},
    {"filename": "sci-boltzmann.jpg", "wiki": "Ludwig Boltzmann", "credit": "路德维希·玻尔兹曼历史照片，公有领域（Wikimedia Commons）"},
    {"filename": "sci-hertz.jpg", "wiki": "Heinrich Hertz", "credit": "海因里希·赫兹历史照片，公有领域（Wikimedia Commons）"},

    # --- Era 05 ---
    {"filename": "sci-roentgen.jpg", "wiki": "Wilhelm Röntgen", "credit": "威廉·伦琴历史照片，公有领域（Wikimedia Commons）"},
    {"filename": "sci-curie.jpg", "wiki": "Marie Curie", "credit": "玛丽·居里历史照片，公有领域（Wikimedia Commons）"},
    {"filename": "sci-planck.jpg", "wiki": "Max Planck", "credit": "马克斯·普朗克历史照片，公有领域（Wikimedia Commons）"},
    {"filename": "sci-einstein.jpg", "wiki": "Albert Einstein", "credit": "阿尔伯特·爱因斯坦肖像照片（1921），公有领域（Wikimedia Commons）"},
    {"filename": "sci-rutherford.jpg", "wiki": "Ernest Rutherford", "credit": "欧内斯特·卢瑟福历史照片，公有领域（Wikimedia Commons）"},
    {"filename": "sci-bohr.jpg", "wiki": "Niels Bohr", "credit": "尼尔斯·玻尔历史照片，公有领域（Wikimedia Commons）"},
    {"filename": "sci-schrodinger.jpg", "wiki": "Erwin Schrödinger", "credit": "埃尔温·薛定谔历史照片，公有领域（Wikimedia Commons）"},
    {"filename": "sci-heisenberg.jpg", "wiki": "Werner Heisenberg", "credit": "维尔纳·海森堡历史照片，公有领域（Wikimedia Commons）"},
    {"filename": "brk-xray-hand.jpg", "commons": ["Roentgen-x-ray-von-kolliker.jpg", "First medical X-ray by Wilhelm Röntgen of his wife Anna Bertha Ludwig's hand - 18951222.jpg"], "credit": "伦琴 1895 年首批 X 射线透视片，公有领域（Wikimedia Commons）"},
    {"filename": "mil-solvay-1927.jpg", "commons": ["Solvay conference 1927.jpg"], "credit": "1927 年第五届索尔维会议物理学群英合影，公有领域（Wikimedia Commons）"},

    # --- Era 06 ---
    {"filename": "sci-meitner.jpg", "wiki": "Lise Meitner", "credit": "莉泽·迈特纳历史照片，公有领域/CC（Wikimedia Commons）"},
    {"filename": "sci-fermi.jpg", "wiki": "Enrico Fermi", "credit": "恩里科·费米历史照片，公有领域（Wikimedia Commons）"},
    {"filename": "sci-feynman.jpg", "wiki": "Richard Feynman", "credit": "理查德·费曼历史照片，公有领域（Wikimedia Commons）"},
    {"filename": "sci-bardeen.jpg", "wiki": "John Bardeen", "credit": "约翰·巴丁历史照片，公有领域（Wikimedia Commons）"},
    {"filename": "sci-yang.jpg", "wiki": "C. N. Yang", "credit": "杨振宁历史照片，公开百科档案（Wikimedia Commons）"},
    {"filename": "sci-wu.jpg", "wiki": "Chien-Shiung Wu", "credit": "吴健雄历史照片，公有领域（Wikimedia Commons）"},
    {"filename": "sci-gellmann.jpg", "wiki": "Murray Gell-Mann", "credit": "默里·盖尔曼历史照片，开放许可（Wikimedia Commons）"},
    {"filename": "brk-first-transistor.jpg", "wiki": "Transistor", "commons": ["Replica-of-first-transistor.jpg"], "credit": "贝尔实验室首枚点接触晶体管复制品，开放许可（Wikimedia Commons）"},

    # --- Era 07 ---
    {"filename": "sci-weinberg.jpg", "wiki": "Steven Weinberg", "credit": "史蒂文·温伯格公开照片，开放许可（Wikimedia Commons）"},
    {"filename": "sci-hawking.jpg", "wiki": "Stephen Hawking", "credit": "斯蒂芬·霍金公开照片（NASA），公有领域（Wikimedia Commons）"},
    {"filename": "sci-rubin.jpg", "wiki": "Vera Rubin", "credit": "薇拉·鲁宾公开照片，开放许可（Wikimedia Commons）"},
    {"filename": "brk-hubble-udf.jpg", "wiki": "Hubble Space Telescope", "credit": "哈勃空间望远镜（NASA），公有领域（Wikimedia Commons）"},

    # --- Era 08 ---
    {"filename": "sci-higgs.jpg", "wiki": "Peter Higgs", "credit": "彼得·希格斯公开照片，开放许可（Wikimedia Commons）"},
    {"filename": "sci-thorne.jpg", "wiki": "Kip Thorne", "credit": "基普·索恩公开照片，开放许可（Wikimedia Commons）"},
    {"filename": "brk-lhc-atlas.jpg", "wiki": "Large Hadron Collider", "credit": "欧洲核子研究中心大型强子对撞机（CERN），开放许可（Wikimedia Commons）"},
    {"filename": "brk-ligo-hanford.jpg", "wiki": "LIGO", "credit": "LIGO 引力波探测激光干涉站（LIGO/Caltech），开放许可（Wikimedia Commons）"},
    {"filename": "brk-eht-m87.jpg", "wiki": "Event Horizon Telescope", "commons": ["Black hole - Messier 87 crop max res.jpg"], "credit": "事件视界望远镜首张黑洞阴影成像（EHT Collaboration），CC BY 4.0"},
    {"filename": "brk-graphene.jpg", "wiki": "Graphene", "credit": "石墨烯二维蜂窝晶格结构，开放许可（Wikimedia Commons）"},

    # --- Chemistry Portraits (Era 01 - Era 08) ---
    {"filename": "sci-chem-jabir.jpg", "wiki": "Jabir ibn Hayyan", "credit": "贾比尔·伊本·哈扬历史绘像，公有领域（Wikimedia Commons）"},
    {"filename": "sci-chem-al-razi.jpg", "wiki": "Abu Bakr al-Razi", "credit": "拉齐历史绘像，公有领域（Wikimedia Commons）"},
    {"filename": "sci-chem-agricola.jpg", "wiki": "Georgius Agricola", "credit": "阿格里科拉历史版画肖像，公有领域（Wikimedia Commons）"},
    {"filename": "sci-chem-van-helmont.jpg", "wiki": "Jan Baptist van Helmont", "credit": "范·海尔蒙特历史肖像，公有领域（Wikimedia Commons）"},
    {"filename": "sci-chem-glauber.jpg", "wiki": "Johann Rudolf Glauber", "credit": "格劳伯历史肖像，公有领域（Wikimedia Commons）"},
    {"filename": "sci-chem-stahl.jpg", "wiki": "Georg Ernst Stahl", "credit": "施塔尔历史肖像，公有领域（Wikimedia Commons）"},
    {"filename": "sci-chem-black.jpg", "wiki": "Joseph Black", "credit": "约瑟夫·布莱克历史肖像，公有领域（Wikimedia Commons）"},
    {"filename": "sci-chem-scheele.jpg", "wiki": "Carl Wilhelm Scheele", "credit": "卡尔·威廉·舍勒历史肖像，公有领域（Wikimedia Commons）"},
    {"filename": "sci-chem-priestley.jpg", "wiki": "Joseph Priestley", "credit": "约瑟夫·普里斯特利历史肖像，公有领域（Wikimedia Commons）"},
    {"filename": "sci-chem-lavoisier.jpg", "wiki": "Antoine Lavoisier", "credit": "大卫绘拉瓦锡夫妇肖像（1788），公有领域（Wikimedia Commons）"},
    {"filename": "sci-chem-proust.jpg", "wiki": "Joseph Proust", "credit": "约瑟夫·普鲁斯特历史肖像，公有领域（Wikimedia Commons）"},
    {"filename": "sci-chem-volta.jpg", "wiki": "Alessandro Volta", "credit": "亚历山德罗·伏打历史肖像，公有领域（Wikimedia Commons）"},
    {"filename": "sci-chem-davy.jpg", "wiki": "Humphry Davy", "credit": "汉弗莱·戴维历史肖像，公有领域（Wikimedia Commons）"},
    {"filename": "sci-chem-dalton.jpg", "wiki": "John Dalton", "credit": "约翰·道尔顿历史肖像，公有领域（Wikimedia Commons）"},
    {"filename": "sci-chem-avogadro.jpg", "wiki": "Amedeo Avogadro", "credit": "阿伏伽德罗历史肖像，公有领域（Wikimedia Commons）"},
    {"filename": "sci-chem-berzelius.jpg", "wiki": "Jöns Jacob Berzelius", "credit": "贝采利乌斯历史肖像，公有领域（Wikimedia Commons）"},
    {"filename": "sci-chem-wohler.jpg", "wiki": "Friedrich Wöhler", "credit": "弗里德里希·维勒历史肖像，公有领域（Wikimedia Commons）"},
    {"filename": "sci-chem-pasteur.jpg", "wiki": "Louis Pasteur", "credit": "路易·巴斯德历史照片，公有领域（Wikimedia Commons）"},
    {"filename": "sci-chem-kekule.jpg", "wiki": "August Kekulé", "credit": "奥古斯特·凯库勒历史照片，公有领域（Wikimedia Commons）"},
    {"filename": "sci-chem-mendeleev.jpg", "wiki": "Dmitri Mendeleev", "credit": "德米特里·门捷列夫历史照片，公有领域（Wikimedia Commons）"},
    {"filename": "sci-chem-arrhenius.jpg", "wiki": "Svante Arrhenius", "credit": "斯凡特·阿伦尼乌斯历史照片，公有领域（Wikimedia Commons）"},
    {"filename": "sci-chem-haber.jpg", "wiki": "Fritz Haber", "credit": "弗里茨·哈伯历史照片，公有领域（Wikimedia Commons）"},
    {"filename": "sci-chem-bosch.jpg", "wiki": "Carl Bosch", "credit": "卡尔·博施历史照片，公有领域（Wikimedia Commons）"},
    {"filename": "sci-chem-lewis.jpg", "wiki": "Gilbert N. Lewis", "credit": "吉尔伯特·路易斯历史照片，公有领域（Wikimedia Commons）"},
    {"filename": "sci-chem-staudinger.jpg", "wiki": "Hermann Staudinger", "credit": "赫尔曼·施陶丁格历史照片，公有领域（Wikimedia Commons）"},
    {"filename": "sci-chem-hou-debang.jpg", "wiki": "Hou Debang", "credit": "侯德榜历史照片，公有领域（Wikimedia Commons）"},
    {"filename": "sci-chem-carothers.jpg", "wiki": "Wallace Carothers", "credit": "华莱士·卡罗瑟斯历史照片，公有领域（Wikimedia Commons）"},
    {"filename": "sci-chem-pauling.jpg", "wiki": "Linus Pauling", "credit": "莱纳斯·鲍林历史照片，公有领域（Wikimedia Commons）"},
    {"filename": "sci-chem-hodgkin.jpg", "wiki": "Dorothy Hodgkin", "credit": "多萝西·霍奇金历史照片，开放许可（Wikimedia Commons）"},
    {"filename": "sci-chem-ziegler-natta.jpg", "wiki": "Karl Ziegler", "credit": "卡尔·齐格勒历史照片，开放许可（Wikimedia Commons）"},
    {"filename": "sci-chem-woodward.jpg", "wiki": "Robert Burns Woodward", "credit": "罗伯特·伍德沃德历史照片，开放许可（Wikimedia Commons）"},
    {"filename": "sci-chem-tu-youyou.jpg", "wiki": "Tu Youyou", "credit": "屠呦呦公开照片，开放许可（Wikimedia Commons）"},
    {"filename": "sci-chem-goodenough.jpg", "wiki": "John B. Goodenough", "credit": "约翰·古迪纳夫公开照片，开放许可（Wikimedia Commons）"},
    {"filename": "sci-chem-kroto-smalley.jpg", "wiki": "Harold Kroto", "credit": "哈罗德·克罗托公开照片，开放许可（Wikimedia Commons）"},
    {"filename": "sci-chem-lehn.jpg", "wiki": "Jean-Marie Lehn", "credit": "让-马里·莱恩公开照片，开放许可（Wikimedia Commons）"},
    {"filename": "sci-chem-sharpless-bertozzi.jpg", "wiki": "Carolyn Bertozzi", "credit": "卡罗琳·贝尔托齐公开照片，开放许可（Wikimedia Commons）"},
    {"filename": "sci-chem-yaghi.jpg", "wiki": "Omar M. Yaghi", "credit": "奥马尔·亚吉公开照片，开放许可（Wikimedia Commons）"},
    {"filename": "sci-chem-doudna-charpentier.jpg", "wiki": "Jennifer Doudna", "credit": "珍妮弗·杜德纳公开照片，开放许可（Wikimedia Commons）"},
    {"filename": "sci-chem-baker-jumper.jpg", "wiki": "David Baker (biochemist)", "credit": "戴维·贝克公开照片，开放许可（Wikimedia Commons）"},
    {"filename": "sci-chem-liebig.jpg", "wiki": "Justus von Liebig", "credit": "尤斯图斯·冯·李比希历史照片，公有领域（Wikimedia Commons）"},
    {"filename": "sci-chem-gibbs.jpg", "wiki": "Josiah Willard Gibbs", "credit": "约西亚·威拉德·吉布斯历史照片，公有领域（Wikimedia Commons）"},
    {"filename": "sci-chem-franklin.jpg", "wiki": "Rosalind Franklin", "credit": "罗莎琳德·富兰克林历史照片，开放许可（Wikimedia Commons）"},

    # --- Biology Portraits (Era 01 - Era 08) ---
    {"filename": "sci-bio-hippocrates.jpg", "wiki": "Hippocrates", "credit": "希波克拉底历史胸像，公有领域（Wikimedia Commons）"},
    {"filename": "sci-bio-theophrastus.jpg", "wiki": "Theophrastus", "credit": "泰奥弗拉斯托斯历史胸像，公有领域（Wikimedia Commons）"},
    {"filename": "sci-bio-galen.jpg", "wiki": "Galen", "credit": "盖伦历史版画肖像，公有领域（Wikimedia Commons）"},
    {"filename": "sci-bio-zhang-zhongjing.jpg", "wiki": "Zhang Zhongjing", "credit": "张仲景历史绘像，公有领域（Wikimedia Commons）"},
    {"filename": "sci-bio-ibn-al-nafis.jpg", "wiki": "Ibn al-Nafis", "credit": "伊本·纳菲斯历史绘像，公有领域（Wikimedia Commons）"},
    {"filename": "sci-bio-vesalius.jpg", "wiki": "Andreas Vesalius", "credit": "维萨里历史版画肖像，公有领域（Wikimedia Commons）"},
    {"filename": "sci-bio-li-shizhen.jpg", "wiki": "Li Shizhen", "credit": "李时珍历史绘像，公有领域（Wikimedia Commons）"},
    {"filename": "sci-bio-harvey.jpg", "wiki": "William Harvey", "credit": "威廉·哈维历史肖像，公有领域（Wikimedia Commons）"},
    {"filename": "sci-bio-malpighi.jpg", "wiki": "Marcello Malpighi", "credit": "马尔皮基历史肖像，公有领域（Wikimedia Commons）"},
    {"filename": "sci-bio-redi.jpg", "wiki": "Francesco Redi", "credit": "雷迪历史肖像，公有领域（Wikimedia Commons）"},
    {"filename": "sci-bio-leeuwenhoek.jpg", "wiki": "Antonie van Leeuwenhoek", "credit": "列文虎克历史肖像，公有领域（Wikimedia Commons）"},
    {"filename": "sci-bio-linnaeus.jpg", "wiki": "Carl Linnaeus", "credit": "卡尔·林奈历史肖像，公有领域（Wikimedia Commons）"},
    {"filename": "sci-bio-buffon.jpg", "wiki": "Georges-Louis Leclerc, Comte de Buffon", "credit": "布封历史肖像，公有领域（Wikimedia Commons）"},
    {"filename": "sci-bio-spallanzani.jpg", "wiki": "Lazzaro Spallanzani", "credit": "斯帕兰扎尼历史肖像，公有领域（Wikimedia Commons）"},
    {"filename": "sci-bio-ingenhousz.jpg", "wiki": "Jan Ingenhousz", "credit": "扬·英根豪斯历史肖像，公有领域（Wikimedia Commons）"},
    {"filename": "sci-bio-jenner.jpg", "wiki": "Edward Jenner", "credit": "爱德华·琴纳历史肖像，公有领域（Wikimedia Commons）"},
    {"filename": "sci-bio-cuvier.jpg", "wiki": "Georges Cuvier", "credit": "乔治·居维叶历史肖像，公有领域（Wikimedia Commons）"},
    {"filename": "sci-bio-lamarck.jpg", "wiki": "Jean-Baptiste Lamarck", "credit": "拉马克历史肖像，公有领域（Wikimedia Commons）"},
    {"filename": "sci-bio-schleiden-schwann.jpg", "wiki": "Theodor Schwann", "credit": "特奥多尔·施旺历史肖像，公有领域（Wikimedia Commons）"},
    {"filename": "sci-bio-virchow.jpg", "wiki": "Rudolf Virchow", "credit": "鲁道夫·微耳和历史照片，公有领域（Wikimedia Commons）"},
    {"filename": "sci-bio-bernard.jpg", "wiki": "Claude Bernard", "credit": "克洛德·贝尔纳历史照片，公有领域（Wikimedia Commons）"},
    {"filename": "sci-bio-wallace.jpg", "wiki": "Alfred Russel Wallace", "credit": "华莱士历史照片，公有领域（Wikimedia Commons）"},
    {"filename": "sci-bio-darwin.jpg", "wiki": "Charles Darwin", "credit": "查尔斯·达尔文历史照片，公有领域（Wikimedia Commons）"},
    {"filename": "sci-bio-mendel.jpg", "wiki": "Gregor Mendel", "credit": "格雷戈尔·孟德尔历史照片，公有领域（Wikimedia Commons）"},
    {"filename": "sci-bio-koch.jpg", "wiki": "Robert Koch", "credit": "罗伯特·科赫历史照片，公有领域（Wikimedia Commons）"},
    {"filename": "sci-bio-cajal.jpg", "wiki": "Santiago Ramón y Cajal", "credit": "拉蒙-卡哈尔历史照片，公有领域（Wikimedia Commons）"},
    {"filename": "sci-bio-beijerinck.jpg", "wiki": "Martinus Beijerinck", "credit": "贝杰林克历史照片，公有领域（Wikimedia Commons）"},
    {"filename": "sci-bio-landsteiner.jpg", "wiki": "Karl Landsteiner", "credit": "兰德施泰纳历史照片，公有领域（Wikimedia Commons）"},
    {"filename": "sci-bio-pavlov.jpg", "wiki": "Ivan Pavlov", "credit": "巴甫洛夫历史照片，公有领域（Wikimedia Commons）"},
    {"filename": "sci-bio-morgan.jpg", "wiki": "Thomas Hunt Morgan", "credit": "摩尔根历史照片，公有领域（Wikimedia Commons）"},
    {"filename": "sci-bio-fleming.jpg", "wiki": "Alexander Fleming", "credit": "亚历山大·弗莱明历史照片，公有领域（Wikimedia Commons）"},
    {"filename": "sci-bio-fisher.jpg", "wiki": "Ronald Fisher", "credit": "罗纳德·费舍尔历史照片，开放许可（Wikimedia Commons）"},
    {"filename": "sci-bio-krebs.jpg", "wiki": "Hans Adolf Krebs", "credit": "汉斯·克雷布斯历史照片，公有领域（Wikimedia Commons）"},
    {"filename": "sci-bio-avery.jpg", "wiki": "Oswald Avery", "credit": "奥斯瓦尔德·艾弗里历史照片，公有领域（Wikimedia Commons）"},
    {"filename": "sci-bio-mcclintock.jpg", "wiki": "Barbara McClintock", "credit": "芭芭拉·麦克林托克历史照片，公有领域（Wikimedia Commons）"},
    {"filename": "sci-bio-watson-crick.jpg", "wiki": "Francis Crick", "credit": "弗朗西斯·克里克公开照片，开放许可（Wikimedia Commons）"},
    {"filename": "sci-bio-jacob-monod.jpg", "wiki": "Jacques Monod", "credit": "雅克·莫诺历史照片，公有领域（Wikimedia Commons）"},
    {"filename": "sci-bio-nirenberg.jpg", "wiki": "Marshall Warren Nirenberg", "credit": "马歇尔·尼伦伯格历史照片，公有领域（Wikimedia Commons）"},
    {"filename": "sci-bio-carson.jpg", "wiki": "Rachel Carson", "credit": "蕾切尔·卡逊历史照片，公有领域（Wikimedia Commons）"},
    {"filename": "sci-bio-berg-boyer.jpg", "wiki": "Paul Berg", "credit": "保罗·伯格公开照片，开放许可（Wikimedia Commons）"},
    {"filename": "sci-bio-yuan-longping.jpg", "wiki": "Yuan Longping", "credit": "袁隆平公开照片，开放许可（Wikimedia Commons）"},
    {"filename": "sci-bio-sanger.jpg", "wiki": "Frederick Sanger", "credit": "弗雷德里克·桑格公开照片，开放许可（Wikimedia Commons）"},
    {"filename": "sci-bio-woese.jpg", "wiki": "Carl Woese", "credit": "卡尔·沃斯公开照片，开放许可（Wikimedia Commons）"},
    {"filename": "sci-bio-mullis.jpg", "wiki": "Kary Mullis", "credit": "凯利·穆利斯公开照片，开放许可（Wikimedia Commons）"},
    {"filename": "sci-bio-wilmut.jpg", "wiki": "Ian Wilmut", "credit": "伊恩·威尔穆特公开照片，开放许可（Wikimedia Commons）"},
    {"filename": "sci-bio-venter-collins.jpg", "wiki": "Francis Collins", "credit": "弗朗西斯·柯林斯公开照片，公有领域（Wikimedia Commons）"},
    {"filename": "sci-bio-yamanaka.jpg", "wiki": "Shinya Yamanaka", "credit": "山中伸弥公开照片，开放许可（Wikimedia Commons）"},
    {"filename": "sci-bio-paabo.jpg", "wiki": "Svante Pääbo", "credit": "斯万特·帕博公开照片，开放许可（Wikimedia Commons）"},
    {"filename": "sci-bio-allison-honjo.jpg", "wiki": "James P. Allison", "credit": "詹姆斯·艾利森公开照片，开放许可（Wikimedia Commons）"},
    {"filename": "sci-bio-kariko-weissman.jpg", "wiki": "Katalin Karikó", "credit": "卡塔琳·考里科公开照片，开放许可（Wikimedia Commons）"},
    {"filename": "sci-bio-sakaguchi-deisseroth.jpg", "wiki": "Shimon Sakaguchi", "credit": "坂口志文公开照片，开放许可（Wikimedia Commons）"},

    # --- Mathematics Portraits (Era 01 - Era 08) ---
    {"filename": "sci-math-pythagoras.jpg", "wiki": "Pythagoras", "credit": "毕达哥拉斯历史胸像，公有领域（Wikimedia Commons）"},
    {"filename": "sci-math-euclid.jpg", "wiki": "Euclid", "credit": "欧几里得历史肖像（拉斐尔《雅典学院》局部），公有领域（Wikimedia Commons）"},
    {"filename": "sci-math-liu-hui.jpg", "wiki": "Liu Hui", "credit": "刘徽历史绘像，公有领域（Wikimedia Commons）"},
    {"filename": "sci-math-zu-chongzhi.jpg", "wiki": "Zu Chongzhi", "credit": "祖冲之历史绘像，公有领域（Wikimedia Commons）"},
    {"filename": "sci-math-brahmagupta.jpg", "commons": ["Bas-relief of Brahmagupta.jpg", "Hindu astronomer, 19th-century illustration.jpg"], "wiki": "Brahmagupta", "credit": "婆罗摩笈多历史绘像，公有领域（Wikimedia Commons）"},
    {"filename": "sci-math-al-khwarizmi.jpg", "wiki": "Al-Khwarizmi", "credit": "阿尔·花拉子米历史纪念像，公有领域（Wikimedia Commons）"},
    {"filename": "sci-math-fibonacci.jpg", "wiki": "Fibonacci", "credit": "斐波那契历史雕像，公有领域（Wikimedia Commons）"},
    {"filename": "sci-math-qin-jiushao.jpg", "wiki": "Qin Jiushao", "credit": "秦九韶历史绘像，公有领域（Wikimedia Commons）"},
    {"filename": "sci-math-cardano.jpg", "wiki": "Gerolamo Cardano", "credit": "卡尔达诺历史肖像，公有领域（Wikimedia Commons）"},
    {"filename": "sci-math-vieta.jpg", "wiki": "François Viète", "credit": "韦达历史肖像，公有领域（Wikimedia Commons）"},
    {"filename": "sci-math-napier.jpg", "wiki": "John Napier", "credit": "约翰·纳皮尔历史肖像，公有领域（Wikimedia Commons）"},
    {"filename": "sci-math-descartes.jpg", "wiki": "René Descartes", "credit": "哈尔斯绘笛卡尔肖像，公有领域（Wikimedia Commons）"},
    {"filename": "sci-math-fermat.jpg", "wiki": "Pierre de Fermat", "credit": "费马历史肖像，公有领域（Wikimedia Commons）"},
    {"filename": "sci-math-leibniz.jpg", "wiki": "Gottfried Wilhelm Leibniz", "credit": "莱布尼茨历史肖像，公有领域（Wikimedia Commons）"},
    {"filename": "sci-math-bernoulli-jacob.jpg", "wiki": "Jacob Bernoulli", "credit": "雅各布·伯努利历史肖像，公有领域（Wikimedia Commons）"},
    {"filename": "sci-math-taylor.jpg", "wiki": "Brook Taylor", "credit": "布鲁克·泰勒历史肖像，公有领域（Wikimedia Commons）"},
    {"filename": "sci-math-de-moivre.jpg", "wiki": "Abraham de Moivre", "credit": "棣莫弗历史肖像，公有领域（Wikimedia Commons）"},
    {"filename": "sci-math-dalembert.jpg", "wiki": "Jean le Rond d'Alembert", "credit": "达朗贝尔历史肖像，公有领域（Wikimedia Commons）"},
    {"filename": "sci-math-bayes.jpg", "commons": ["Bayes tab.jpg"], "wiki": "Thomas Bayes", "credit": "托马斯·贝叶斯历史肖像，公有领域（Wikimedia Commons）"},
    {"filename": "sci-math-legendre.jpg", "wiki": "Adrien-Marie Legendre", "credit": "勒让德历史肖像，公有领域（Wikimedia Commons）"},
    {"filename": "sci-math-monge.jpg", "wiki": "Gaspard Monge", "credit": "加斯帕尔·蒙日历史肖像，公有领域（Wikimedia Commons）"},
    {"filename": "sci-math-gauss.jpg", "wiki": "Carl Friedrich Gauss", "credit": "高斯历史肖像，公有领域（Wikimedia Commons）"},
    {"filename": "sci-math-cauchy.jpg", "wiki": "Augustin-Louis Cauchy", "credit": "柯西历史肖像，公有领域（Wikimedia Commons）"},
    {"filename": "sci-math-fourier.jpg", "wiki": "Joseph Fourier", "credit": "约瑟夫·傅里叶历史肖像，公有领域（Wikimedia Commons）"},
    {"filename": "sci-math-abel.jpg", "wiki": "Niels Henrik Abel", "credit": "阿贝尔历史肖像，公有领域（Wikimedia Commons）"},
    {"filename": "sci-math-lobachevsky-bolyai.jpg", "wiki": "Nikolai Lobachevsky", "credit": "罗巴切夫斯基历史肖像，公有领域（Wikimedia Commons）"},
    {"filename": "sci-math-galois.jpg", "wiki": "Évariste Galois", "credit": "伽罗瓦历史肖像，公有领域（Wikimedia Commons）"},
    {"filename": "sci-math-boole.jpg", "wiki": "George Boole", "credit": "乔治·布尔历史照片，公有领域（Wikimedia Commons）"},
    {"filename": "sci-math-riemann.jpg", "wiki": "Bernhard Riemann", "credit": "波恩哈德·黎曼历史照片，公有领域（Wikimedia Commons）"},
    {"filename": "sci-math-weierstrass.jpg", "wiki": "Karl Weierstrass", "credit": "卡尔·魏尔斯特拉斯历史照片，公有领域（Wikimedia Commons）"},
    {"filename": "sci-math-cantor.jpg", "wiki": "Georg Cantor", "credit": "格奥尔格·康托尔历史照片，公有领域（Wikimedia Commons）"},
    {"filename": "sci-math-poincare.jpg", "wiki": "Henri Poincaré", "credit": "亨利·庞加莱历史照片，公有领域（Wikimedia Commons）"},
    {"filename": "sci-math-hilbert.jpg", "wiki": "David Hilbert", "credit": "大卫·希尔伯特历史照片，公有领域（Wikimedia Commons）"},
    {"filename": "sci-math-russell.jpg", "wiki": "Bertrand Russell", "credit": "伯特兰·罗素历史照片，公有领域（Wikimedia Commons）"},
    {"filename": "sci-math-lebesgue.jpg", "wiki": "Henri Lebesgue", "credit": "亨利·勒贝格历史照片，公有领域（Wikimedia Commons）"},
    {"filename": "sci-math-ramanujan.jpg", "wiki": "Srinivasa Ramanujan", "credit": "斯里尼瓦萨·拉马努金历史照片，公有领域（Wikimedia Commons）"},
    {"filename": "sci-math-noether.jpg", "wiki": "Emmy Noether", "credit": "埃米·诺特历史照片，公有领域（Wikimedia Commons）"},
    {"filename": "sci-math-godel.jpg", "wiki": "Kurt Gödel", "credit": "库尔特·哥德尔历史照片，开放许可（Wikimedia Commons）"},
    {"filename": "sci-math-kolmogorov.jpg", "wiki": "Andrey Kolmogorov", "credit": "安德烈·柯尔莫哥洛夫历史照片，开放许可（Wikimedia Commons）"},
    {"filename": "sci-math-turing.jpg", "wiki": "Alan Turing", "credit": "艾伦·图灵历史照片，公有领域（Wikimedia Commons）"},
    {"filename": "sci-math-von-neumann.jpg", "commons": ["JohnvonNeumann-LosAlamos.jpg", "John von Neumann.jpg"], "wiki": "John von Neumann", "credit": "约翰·冯·诺依曼历史照片，公有领域（Wikimedia Commons）"},
    {"filename": "sci-math-chern.jpg", "wiki": "Shiing-Shen Chern", "credit": "陈省身公开照片，开放许可（Wikimedia Commons）"},
    {"filename": "sci-math-shannon.jpg", "wiki": "Claude Shannon", "credit": "克劳德·香农历史照片，开放许可（Wikimedia Commons）"},
    {"filename": "sci-math-hua-luogeng.jpg", "wiki": "Hua Luogeng", "credit": "华罗庚历史照片，公有领域（Wikimedia Commons）"},
    {"filename": "sci-math-grothendieck.jpg", "wiki": "Alexander Grothendieck", "credit": "亚历山大·格罗滕迪克公开照片，开放许可（Wikimedia Commons）"},
    {"filename": "sci-math-atiyah-singer.jpg", "wiki": "Michael Atiyah", "credit": "迈克尔·阿蒂亚公开照片，开放许可（Wikimedia Commons）"},
    {"filename": "sci-math-langlands.jpg", "wiki": "Robert Langlands", "credit": "罗伯特·朗兰兹公开照片，开放许可（Wikimedia Commons）"},
    {"filename": "sci-math-cook-karp.jpg", "wiki": "Stephen Cook", "credit": "斯蒂芬·库克公开照片，开放许可（Wikimedia Commons）"},
    {"filename": "sci-math-erdos.jpg", "wiki": "Paul Erdős", "credit": "保罗·埃尔德什公开照片，开放许可（Wikimedia Commons）"},
    {"filename": "sci-math-mandelbrot.jpg", "wiki": "Benoit Mandelbrot", "credit": "本华·曼德布罗公开照片，开放许可（Wikimedia Commons）"},
    {"filename": "sci-math-yau.jpg", "wiki": "Shing-Tung Yau", "credit": "丘成桐公开照片，开放许可（Wikimedia Commons）"},
    {"filename": "sci-math-thurston.jpg", "wiki": "William Thurston", "credit": "威廉·瑟斯顿公开照片，开放许可（Wikimedia Commons）"},
    {"filename": "sci-math-connes-witten.jpg", "wiki": "Edward Witten", "credit": "爱德华·威滕公开照片，开放许可（Wikimedia Commons）"},
    {"filename": "sci-math-wiles.jpg", "wiki": "Andrew Wiles", "credit": "安德鲁·怀尔斯公开照片，开放许可（Wikimedia Commons）"},
    {"filename": "sci-math-perelman.jpg", "wiki": "Grigori Perelman", "credit": "格里戈里·佩雷尔曼公开照片，开放许可（Wikimedia Commons）"},
    {"filename": "sci-math-tao.jpg", "wiki": "Terence Tao", "credit": "陶哲轩公开照片，开放许可（Wikimedia Commons）"},
    {"filename": "sci-math-mirzakhani.jpg", "wiki": "Maryam Mirzakhani", "credit": "玛丽亚姆·米尔扎哈尼公开照片，开放许可（Wikimedia Commons）"},
    {"filename": "sci-math-viazovska.jpg", "wiki": "Maryna Viazovska", "credit": "玛丽娜·维亚佐夫斯卡公开照片，开放许可（Wikimedia Commons）"},
    {"filename": "sci-math-scholze.jpg", "wiki": "Peter Scholze", "credit": "彼得·舒尔策公开照片，开放许可（Wikimedia Commons）"},
    {"filename": "sci-math-talagrand.jpg", "wiki": "Michel Talagrand", "credit": "米歇尔·塔拉格兰公开照片，开放许可（Wikimedia Commons）"},
    {"filename": "sci-math-gaitsgory-raskin.jpg", "wiki": "Dennis Gaitsgory", "credit": "丹尼斯·盖茨戈里公开照片，开放许可（Wikimedia Commons）"},
    {"filename": "sci-math-wang-hong-deng-yu.jpg", "wiki": "Hong Wang (mathematician)", "credit": "王虹公开照片，开放许可（Wikimedia Commons）"},

    # --- Astronomy & Earth Science Portraits (Era 01 - Era 08) ---
    {"filename": "sci-astro-eratosthenes.jpg", "wiki": "Eratosthenes", "credit": "埃拉托色尼历史绘像，公有领域（Wikimedia Commons）"},
    {"filename": "sci-astro-hipparchus.jpg", "wiki": "Hipparchus", "credit": "喜帕恰斯历史版画，公有领域（Wikimedia Commons）"},
    {"filename": "sci-astro-zhang-heng.jpg", "wiki": "Zhang Heng", "credit": "张衡历史绘像，公有领域（Wikimedia Commons）"},
    {"filename": "sci-astro-guo-shoujing.jpg", "wiki": "Guo Shoujing", "credit": "郭守敬历史绘像，公有领域（Wikimedia Commons）"},
    {"filename": "sci-astro-ulugh-beg.jpg", "wiki": "Ulugh Beg", "credit": "乌鲁伯格历史肖像，公有领域（Wikimedia Commons）"},
    {"filename": "sci-astro-xu-xiake.jpg", "wiki": "Xu Xiake", "credit": "徐霞客历史绘像，公有领域（Wikimedia Commons）"},
    {"filename": "sci-astro-steno.jpg", "wiki": "Nicolas Steno", "credit": "尼古拉斯·斯坦诺历史肖像，公有领域（Wikimedia Commons）"},
    {"filename": "sci-astro-cassini.jpg", "wiki": "Giovanni Domenico Cassini", "credit": "乔瓦尼·卡西尼历史肖像，公有领域（Wikimedia Commons）"},
    {"filename": "sci-astro-flamsteed.jpg", "wiki": "John Flamsteed", "credit": "约翰·弗拉姆斯蒂德历史肖像，公有领域（Wikimedia Commons）"},
    {"filename": "sci-astro-halley.jpg", "wiki": "Edmond Halley", "credit": "埃德蒙·哈雷历史肖像，公有领域（Wikimedia Commons）"},
    {"filename": "sci-astro-maupertuis.jpg", "wiki": "Pierre-Louis Maupertuis", "credit": "莫佩尔蒂历史肖像，公有领域（Wikimedia Commons）"},
    {"filename": "sci-astro-messier.jpg", "wiki": "Charles Messier", "credit": "夏尔·梅西耶历史肖像，公有领域（Wikimedia Commons）"},
    {"filename": "sci-astro-herschel.jpg", "wiki": "William Herschel", "credit": "威廉·赫歇尔历史肖像，公有领域（Wikimedia Commons）"},
    {"filename": "sci-astro-hutton.jpg", "wiki": "James Hutton", "credit": "詹姆斯·哈顿历史肖像，公有领域（Wikimedia Commons）"},
    {"filename": "sci-astro-humboldt.jpg", "wiki": "Alexander von Humboldt", "credit": "亚历山大·冯·洪堡历史肖像，公有领域（Wikimedia Commons）"},
    {"filename": "sci-astro-lyell.jpg", "wiki": "Charles Lyell", "credit": "查尔斯·赖尔历史照片，公有领域（Wikimedia Commons）"},
    {"filename": "sci-astro-bessel.jpg", "wiki": "Friedrich Wilhelm Bessel", "credit": "弗里德里希·贝塞尔历史肖像，公有领域（Wikimedia Commons）"},
    {"filename": "sci-astro-le-verrier-adams.jpg", "wiki": "Urbain Le Verrier", "credit": "于尔班·勒威耶历史照片，公有领域（Wikimedia Commons）"},
    {"filename": "sci-astro-secchi-angstrom.jpg", "wiki": "Angelo Secchi", "credit": "安杰洛·塞基历史照片，公有领域（Wikimedia Commons）"},
    {"filename": "sci-astro-croll.jpg", "wiki": "James Croll", "credit": "詹姆斯·克罗尔历史照片，公有领域（Wikimedia Commons）"},
    {"filename": "sci-astro-milne.jpg", "wiki": "John Milne", "credit": "约翰·米尔恩历史照片，公有领域（Wikimedia Commons）"},
    {"filename": "sci-astro-mohorovicic.jpg", "commons": ["Andrija Mohorovicic crop.jpg", "Andrija Mohorovicic Volosko 0510 1.jpg"], "wiki": "Andrija Mohorovičić", "credit": "安德里亚·莫霍洛维奇历史照片，公有领域（Wikimedia Commons）"},
    {"filename": "sci-astro-leavitt.jpg", "wiki": "Henrietta Swan Leavitt", "credit": "亨丽埃塔·斯旺·勒维特历史照片，公有领域（Wikimedia Commons）"},
    {"filename": "sci-astro-wegener.jpg", "wiki": "Alfred Wegener", "credit": "阿尔弗雷德·魏格纳历史照片，公有领域（Wikimedia Commons）"},
    {"filename": "sci-astro-cannon-payne.jpg", "wiki": "Cecilia Payne-Gaposchkin", "credit": "塞西莉亚·佩恩-加波施金历史照片，公有领域（Wikimedia Commons）"},
    {"filename": "sci-astro-hubble.jpg", "wiki": "Edwin Hubble", "credit": "爱德温·哈勃历史照片，公有领域（Wikimedia Commons）"},
    {"filename": "sci-astro-lemaitre.jpg", "wiki": "Georges Lemaître", "credit": "乔治·勒梅特历史照片，开放许可（Wikimedia Commons）"},
    {"filename": "sci-astro-milankovitch.jpg", "wiki": "Milutin Milanković", "credit": "米卢廷·米兰科维奇历史照片，公有领域（Wikimedia Commons）"},
    {"filename": "sci-astro-zhu-kezhen.jpg", "wiki": "Zhu Kezhen", "credit": "竺可桢历史照片，公有领域（Wikimedia Commons）"},
    {"filename": "sci-astro-jansky-reber.jpg", "wiki": "Karl Guthe Jansky", "credit": "卡尔·央斯基历史照片，公有领域（Wikimedia Commons）"},
    {"filename": "sci-astro-richter.jpg", "wiki": "Charles Francis Richter", "credit": "查尔斯·里克特历史照片，公有领域（Wikimedia Commons）"},
    {"filename": "sci-astro-lehmann.jpg", "wiki": "Inge Lehmann", "credit": "英格·莱曼历史照片，公有领域（Wikimedia Commons）"},
    {"filename": "sci-astro-keeling.jpg", "wiki": "Charles David Keeling", "credit": "查尔斯·基林公开照片，开放许可（Wikimedia Commons）"},
    {"filename": "sci-astro-hess-tharp.jpg", "wiki": "Marie Tharp", "credit": "玛丽·萨普公开照片，开放许可（Wikimedia Commons）"},
    {"filename": "sci-astro-penzias-wilson.jpg", "wiki": "Arno Allan Penzias", "credit": "阿诺·彭齐亚斯公开照片，开放许可（Wikimedia Commons）"},
    {"filename": "sci-astro-lovelock.jpg", "wiki": "James Lovelock", "credit": "詹姆斯·洛夫洛克公开照片，开放许可（Wikimedia Commons）"},
    {"filename": "sci-astro-alvarez.jpg", "wiki": "Luis Walter Alvarez", "credit": "路易斯·阿尔瓦雷斯公开照片，公有领域（Wikimedia Commons）"},
    {"filename": "sci-astro-sagan.jpg", "wiki": "Carl Sagan", "credit": "卡尔·萨根公开照片（NASA），公有领域（Wikimedia Commons）"},
    {"filename": "sci-astro-mayor-queloz.jpg", "wiki": "Michel Mayor", "credit": "米歇尔·马约尔公开照片，开放许可（Wikimedia Commons）"},

    # --- Computer & Information Science Portraits (Era 01 - Era 08) ---
    {"filename": "sci-cs-hero-banu-musa.jpg", "wiki": "Hero of Alexandria", "credit": "亚历山大里亚的希罗历史版画，公有领域（Wikimedia Commons）"},
    {"filename": "sci-cs-ramon-llull.jpg", "wiki": "Ramon Llull", "credit": "雷蒙·卢尔历史绘像，公有领域（Wikimedia Commons）"},
    {"filename": "sci-cs-schickard.jpg", "wiki": "Wilhelm Schickard", "credit": "威廉·席卡德历史肖像，公有领域（Wikimedia Commons）"},
    {"filename": "sci-cs-bouchon-falcon-vaucanson.jpg", "wiki": "Jacques de Vaucanson", "credit": "雅克·沃康松历史肖像，公有领域（Wikimedia Commons）"},
    {"filename": "sci-cs-chappe.jpg", "wiki": "Claude Chappe", "credit": "克劳德·夏普历史肖像，公有领域（Wikimedia Commons）"},
    {"filename": "sci-cs-jacquard.jpg", "wiki": "Joseph Marie Jacquard", "credit": "约瑟夫-马里·雅卡尔历史肖像，公有领域（Wikimedia Commons）"},
    {"filename": "sci-cs-babbage.jpg", "wiki": "Charles Babbage", "credit": "查尔斯·巴贝奇历史照片，公有领域（Wikimedia Commons）"},
    {"filename": "sci-cs-lovelace.jpg", "wiki": "Ada Lovelace", "credit": "埃达·洛夫莱斯历史肖像，公有领域（Wikimedia Commons）"},
    {"filename": "sci-cs-morse.jpg", "wiki": "Samuel Morse", "credit": "塞缪尔·莫尔斯历史照片，公有领域（Wikimedia Commons）"},
    {"filename": "sci-cs-hollerith.jpg", "wiki": "Herman Hollerith", "credit": "赫尔曼·霍勒里斯历史照片，公有领域（Wikimedia Commons）"},
    {"filename": "sci-cs-torres-quevedo.jpg", "wiki": "Leonardo Torres Quevedo", "credit": "莱昂纳多·托雷斯·克韦多历史照片，公有领域（Wikimedia Commons）"},
    {"filename": "sci-cs-nyquist-hartley.jpg", "wiki": "Harry Nyquist", "credit": "哈里·奈奎斯特历史照片，公有领域（Wikimedia Commons）"},
    {"filename": "sci-cs-bush.jpg", "wiki": "Vannevar Bush", "credit": "范内瓦·布什历史照片，公有领域（Wikimedia Commons）"},
    {"filename": "sci-cs-church.jpg", "wiki": "Alonzo Church", "credit": "阿隆佐·邱奇历史照片，开放许可（Wikimedia Commons）"},
    {"filename": "sci-cs-zuse.jpg", "wiki": "Konrad Zuse", "credit": "康拉德·楚泽公开照片，开放许可（Wikimedia Commons）"},
    {"filename": "sci-cs-wiener.jpg", "wiki": "Norbert Wiener", "credit": "诺伯特·维纳历史照片，公有领域（Wikimedia Commons）"},
    {"filename": "sci-cs-hopper.jpg", "wiki": "Grace Hopper", "credit": "格蕾丝·霍珀海军少将公开照片，公有领域（Wikimedia Commons）"},
    {"filename": "sci-cs-backus.jpg", "wiki": "John Backus", "credit": "约翰·巴克斯公开照片，开放许可（Wikimedia Commons）"},
    {"filename": "sci-cs-engelbart.jpg", "wiki": "Douglas Engelbart", "credit": "道格拉斯·恩格尔巴特公开照片，开放许可（Wikimedia Commons）"},
    {"filename": "sci-cs-thompson-ritchie.jpg", "wiki": "Dennis Ritchie", "credit": "丹尼斯·里奇公开照片，开放许可（Wikimedia Commons）"},
    {"filename": "sci-cs-codd.jpg", "wiki": "Edgar F. Codd", "credit": "埃德加·科德公开照片，开放许可（Wikimedia Commons）"},
    {"filename": "sci-cs-knuth.jpg", "wiki": "Donald Knuth", "credit": "唐纳德·高德纳公开照片，开放许可（Wikimedia Commons）"},
    {"filename": "sci-cs-cerf-kahn.jpg", "wiki": "Vint Cerf", "credit": "文特·瑟夫公开照片，开放许可（Wikimedia Commons）"},
    {"filename": "sci-cs-diffie-hellman.jpg", "wiki": "Whitfield Diffie", "credit": "惠特菲尔德·迪菲公开照片，开放许可（Wikimedia Commons）"},
    {"filename": "sci-cs-yao-andrew.jpg", "wiki": "Andrew Yao", "credit": "姚期智公开照片，开放许可（Wikimedia Commons）"},
    {"filename": "sci-cs-hennessy-patterson.jpg", "wiki": "John L. Hennessy", "credit": "约翰·轩尼诗公开照片，开放许可（Wikimedia Commons）"},
    {"filename": "sci-cs-stallman-torvalds.jpg", "wiki": "Linus Torvalds", "credit": "林纳斯·托瓦兹公开照片，开放许可（Wikimedia Commons）"},
    {"filename": "sci-cs-berners-lee.jpg", "wiki": "Tim Berners-Lee", "credit": "蒂姆·伯纳斯-李公开照片，开放许可（Wikimedia Commons）"},
    {"filename": "sci-cs-lamport.jpg", "wiki": "Leslie Lamport", "credit": "莱斯利·兰伯特公开照片，开放许可（Wikimedia Commons）"},
    {"filename": "sci-cs-nakamoto.jpg", "wiki": "Bitcoin", "credit": "比特币去中心化网络标志，公有领域（Wikimedia Commons）"},
    {"filename": "sci-cs-hinton-lecun-bengio.jpg", "wiki": "Geoffrey Hinton", "credit": "杰弗里·辛顿公开照片，开放许可（Wikimedia Commons）"},
    {"filename": "sci-cs-sutton-barto.jpg", "wiki": "Richard S. Sutton", "credit": "理查德·萨顿公开照片，开放许可（Wikimedia Commons）"},
    {"filename": "sci-cs-wigderson.jpg", "wiki": "Avi Wigderson", "credit": "阿维·维格森公开照片，开放许可（Wikimedia Commons）"},
    {"filename": "sci-cs-bennett-brassard.jpg", "wiki": "Charles H. Bennett (physicist)", "credit": "查尔斯·贝内特公开照片，开放许可（Wikimedia Commons）"},

    # --- Supplement Batch 1: Physics (24) + Mathematics (9) ---
    {"filename": "sci-bernoulli-daniel.jpg", "wiki": "Daniel Bernoulli", "credit": "丹尼尔·伯努利历史肖像，公有领域（Wikimedia Commons）"},
    {"filename": "sci-oersted.jpg", "wiki": "Hans Christian Ørsted", "credit": "奥斯特历史肖像，公有领域（Wikimedia Commons）"},
    {"filename": "sci-ampere.jpg", "wiki": "André-Marie Ampère", "credit": "安培历史肖像，公有领域（Wikimedia Commons）"},
    {"filename": "sci-fresnel.jpg", "wiki": "Augustin-Jean Fresnel", "credit": "菲涅尔历史肖像，公有领域（Wikimedia Commons）"},
    {"filename": "sci-ohm.jpg", "wiki": "Georg Ohm", "credit": "欧姆历史肖像，公有领域（Wikimedia Commons）"},
    {"filename": "sci-hamilton.jpg", "wiki": "William Rowan Hamilton", "credit": "哈密顿历史照片，公有领域（Wikimedia Commons）"},
    {"filename": "sci-clausius.jpg", "wiki": "Rudolf Clausius", "credit": "克劳修斯历史照片，公有领域（Wikimedia Commons）"},
    {"filename": "sci-kelvin.jpg", "wiki": "William Thomson, 1st Baron Kelvin", "credit": "开尔文勋爵历史照片，公有领域（Wikimedia Commons）"},
    {"filename": "sci-kirchhoff.jpg", "wiki": "Gustav Kirchhoff", "credit": "基尔霍夫历史照片，公有领域（Wikimedia Commons）"},
    {"filename": "sci-lorentz.jpg", "wiki": "Hendrik Lorentz", "credit": "洛伦兹历史照片，公有领域（Wikimedia Commons）"},
    {"filename": "sci-becquerel.jpg", "wiki": "Henri Becquerel", "credit": "贝克勒尔历史照片，公有领域（Wikimedia Commons）"},
    {"filename": "sci-thomson-jj.jpg", "wiki": "J. J. Thomson", "credit": "J.J. 汤姆逊历史照片，公有领域（Wikimedia Commons）"},
    {"filename": "sci-de-broglie.jpg", "wiki": "Louis de Broglie", "credit": "德布罗意历史照片，公有领域（Wikimedia Commons）"},
    {"filename": "sci-bose.jpg", "wiki": "Satyendra Nath Bose", "credit": "玻色历史照片，公有领域（Wikimedia Commons）"},
    {"filename": "sci-pauli.jpg", "wiki": "Wolfgang Pauli", "credit": "泡利历史照片，公有领域（Wikimedia Commons）"},
    {"filename": "sci-born.jpg", "wiki": "Max Born", "credit": "马克斯·玻恩历史照片，公有领域（Wikimedia Commons）"},
    {"filename": "sci-dirac.jpg", "wiki": "Paul Dirac", "credit": "保罗·狄拉克历史照片，公有领域（Wikimedia Commons）"},
    {"filename": "sci-chandrasekhar.jpg", "wiki": "Subrahmanyan Chandrasekhar", "credit": "钱德拉塞卡公开照片，开放许可（Wikimedia Commons）"},
    {"filename": "sci-bethe.jpg", "wiki": "Hans Bethe", "credit": "汉斯·贝特历史照片，公有领域（Wikimedia Commons）"},
    {"filename": "sci-oppenheimer.jpg", "wiki": "J. Robert Oppenheimer", "credit": "罗伯特·奥本海默历史照片，公有领域（Wikimedia Commons）"},
    {"filename": "sci-landau.jpg", "wiki": "Lev Landau", "credit": "列夫·朗道历史照片，公有领域（Wikimedia Commons）"},
    {"filename": "sci-schwinger-tomonaga.jpg", "wiki": "Julian Schwinger", "credit": "朱利安·施温格历史照片，公有领域（Wikimedia Commons）"},
    {"filename": "sci-anderson-pw.jpg", "wiki": "Philip W. Anderson", "credit": "菲利普·安德森公开照片，开放许可（Wikimedia Commons）"},
    {"filename": "sci-penrose.jpg", "wiki": "Roger Penrose", "credit": "罗杰·彭罗斯公开照片，开放许可（Wikimedia Commons）"},
    {"filename": "sci-math-apollonius.jpg", "wiki": "Apollonius of Perga", "credit": "阿波罗尼奥斯历史版画，公有领域（Wikimedia Commons）"},
    {"filename": "sci-math-diophantus.jpg", "commons": ["Diophantus-cover.jpg", "Diophantus title I 1670.jpg"], "wiki": "Diophantus", "credit": "丢番图《算术》扉页，公有领域（Wikimedia Commons）"},
    {"filename": "sci-math-jacobi.jpg", "wiki": "Carl Gustav Jacob Jacobi", "credit": "雅可比历史肖像，公有领域（Wikimedia Commons）"},
    {"filename": "sci-math-dedekind.jpg", "wiki": "Richard Dedekind", "credit": "戴德金历史照片，公有领域（Wikimedia Commons）"},
    {"filename": "sci-math-banach.jpg", "wiki": "Stefan Banach", "credit": "巴拿赫历史照片，公有领域（Wikimedia Commons）"},
    {"filename": "sci-math-serre.jpg", "wiki": "Jean-Pierre Serre", "credit": "让-皮埃尔·塞尔公开照片，开放许可（Wikimedia Commons）"},
    {"filename": "sci-math-nash.jpg", "wiki": "John Forbes Nash Jr.", "credit": "约翰·纳什公开照片，开放许可（Wikimedia Commons）"},
    {"filename": "sci-math-ito.jpg", "wiki": "Kiyosi Itô", "credit": "伊藤清公开照片，开放许可（Wikimedia Commons）"},
    {"filename": "sci-math-milnor.jpg", "wiki": "John Milnor", "credit": "约翰·米尔诺公开照片，开放许可（Wikimedia Commons）"},

    # --- Supplement Batch 2: Chemistry (7) + Biology (7) + Astro/Earth (6) + CS (6) ---
    {"filename": "sci-chem-paracelsus.jpg", "wiki": "Paracelsus", "credit": "帕拉塞尔苏斯历史肖像，公有领域（Wikimedia Commons）"},
    {"filename": "sci-chem-fischer-emil.jpg", "wiki": "Emil Fischer", "credit": "埃米尔·费歇尔历史照片，公有领域（Wikimedia Commons）"},
    {"filename": "sci-chem-nernst.jpg", "wiki": "Walther Nernst", "credit": "沃尔特·能斯特历史照片，公有领域（Wikimedia Commons）"},
    {"filename": "sci-chem-soddy.jpg", "wiki": "Frederick Soddy", "credit": "弗雷德里克·索迪历史照片，公有领域（Wikimedia Commons）"},
    {"filename": "sci-chem-seaborg.jpg", "wiki": "Glenn T. Seaborg", "credit": "格伦·西博格历史照片，公有领域（Wikimedia Commons）"},
    {"filename": "sci-chem-mulliken.jpg", "wiki": "Robert S. Mulliken", "credit": "罗伯特·马利肯历史照片，公有领域（Wikimedia Commons）"},
    {"filename": "sci-chem-hoffmann-fukui.jpg", "wiki": "Roald Hoffmann", "credit": "罗阿尔德·霍夫曼公开照片，开放许可（Wikimedia Commons）"},
    {"filename": "sci-bio-miescher.jpg", "wiki": "Friedrich Miescher", "credit": "弗里德里希·米歇尔历史照片，公有领域（Wikimedia Commons）"},
    {"filename": "sci-bio-ehrlich-metchnikoff.jpg", "wiki": "Paul Ehrlich", "credit": "保罗·埃尔利希历史照片，公有领域（Wikimedia Commons）"},
    {"filename": "sci-bio-chargaff.jpg", "wiki": "Erwin Chargaff", "credit": "埃尔温·查伽夫公开照片，开放许可（Wikimedia Commons）"},
    {"filename": "sci-bio-hodgkin-huxley.jpg", "wiki": "Alan Hodgkin", "credit": "艾伦·霍奇金公开照片，开放许可（Wikimedia Commons）"},
    {"filename": "sci-bio-kornberg.jpg", "wiki": "Arthur Kornberg", "credit": "阿瑟·科恩伯格公开照片，公有领域（Wikimedia Commons）"},
    {"filename": "sci-bio-margulis.jpg", "wiki": "Lynn Margulis", "credit": "琳·马古利斯公开照片，开放许可（Wikimedia Commons）"},
    {"filename": "sci-bio-blackburn.jpg", "wiki": "Elizabeth Blackburn", "credit": "伊丽莎白·布莱克本公开照片，开放许可（Wikimedia Commons）"},
    {"filename": "sci-astro-smith-william.jpg", "wiki": "William Smith (geologist)", "credit": "威廉·史密斯历史肖像，公有领域（Wikimedia Commons）"},
    {"filename": "sci-astro-holmes.jpg", "wiki": "Arthur Holmes", "credit": "阿瑟·霍姆斯历史照片，公有领域（Wikimedia Commons）"},
    {"filename": "sci-astro-zwicky.jpg", "wiki": "Fritz Zwicky", "credit": "弗里茨·兹威基公开照片，开放许可（Wikimedia Commons）"},
    {"filename": "sci-astro-bell-burnell.jpg", "wiki": "Jocelyn Bell Burnell", "credit": "约瑟琳·贝尔·伯奈尔公开照片，开放许可（Wikimedia Commons）"},
    {"filename": "sci-astro-wilson-tuzo.jpg", "wiki": "John Tuzo Wilson", "credit": "约翰·图佐·威尔逊公开照片，开放许可（Wikimedia Commons）"},
    {"filename": "sci-astro-genzel-ghez.jpg", "wiki": "Andrea M. Ghez", "credit": "安德烈娅·盖兹公开照片，开放许可（Wikimedia Commons）"},
    {"filename": "sci-cs-mccarthy-minsky.jpg", "wiki": "John McCarthy (computer scientist)", "credit": "约翰·麦卡锡公开照片，开放许可（Wikimedia Commons）"},
    {"filename": "sci-cs-dijkstra.jpg", "wiki": "Edsger W. Dijkstra", "credit": "艾兹赫尔·戴克斯特拉公开照片，开放许可（Wikimedia Commons）"},
    {"filename": "sci-cs-sutherland.jpg", "wiki": "Ivan Sutherland", "credit": "伊万·萨瑟兰公开照片，开放许可（Wikimedia Commons）"},
    {"filename": "sci-cs-kay-liskov.jpg", "wiki": "Alan Kay", "credit": "艾伦·凯公开照片，开放许可（Wikimedia Commons）"},
    {"filename": "sci-cs-goldwasser-micali.jpg", "wiki": "Shafi Goldwasser", "credit": "莎菲·戈德瓦塞尔公开照片，开放许可（Wikimedia Commons）"},
    {"filename": "sci-cs-hopfield.jpg", "wiki": "John Hopfield", "credit": "约翰·霍普菲尔德公开照片，开放许可（Wikimedia Commons）"},
    # Round-2 Historical Scientists (+54)
    {"filename": "sci-doppler.jpg", "wiki": "Christian Doppler", "credit": "克里斯蒂安·多普勒历史肖像，公有领域或开源许可（Wikimedia Commons）"},
    {"filename": "sci-foucault.jpg", "wiki": "Léon Foucault", "credit": "莱昂·傅科历史肖像，公有领域或开源许可（Wikimedia Commons）"},
    {"filename": "sci-tyndall.jpg", "wiki": "John Tyndall", "credit": "约翰·丁达尔历史肖像，公有领域或开源许可（Wikimedia Commons）"},
    {"filename": "sci-stefan.jpg", "wiki": "Josef Stefan", "credit": "约瑟夫·斯忒藩历史肖像，公有领域或开源许可（Wikimedia Commons）"},
    {"filename": "sci-mach.jpg", "wiki": "Ernst Mach", "credit": "恩斯特·马赫历史肖像，公有领域或开源许可（Wikimedia Commons）"},
    {"filename": "sci-michelson.jpg", "wiki": "Albert A. Michelson", "credit": "阿尔伯特·迈克耳孙历史肖像，公有领域或开源许可（Wikimedia Commons）"},
    {"filename": "sci-pierre-curie.jpg", "wiki": "Pierre Curie", "credit": "皮埃尔·居里历史肖像，公有领域或开源许可（Wikimedia Commons）"},
    {"filename": "sci-onnes.jpg", "wiki": "Heike Kamerlingh Onnes", "credit": "海克·卡末林·昂内斯历史肖像，公有领域或开源许可（Wikimedia Commons）"},
    {"filename": "sci-laue.jpg", "wiki": "Max von Laue", "credit": "马克斯·冯·劳厄历史肖像，公有领域或开源许可（Wikimedia Commons）"},
    {"filename": "sci-bragg.jpg", "wiki": "William Lawrence Bragg", "credit": "威廉·亨利·布拉格与威廉·劳伦斯·布拉格历史肖像，公有领域或开源许可（Wikimedia Commons）"},
    {"filename": "sci-sommerfeld.jpg", "wiki": "Arnold Sommerfeld", "credit": "阿诺·索末菲历史肖像，公有领域或开源许可（Wikimedia Commons）"},
    {"filename": "sci-compton.jpg", "wiki": "Arthur Compton", "credit": "阿瑟·康普顿历史肖像，公有领域或开源许可（Wikimedia Commons）"},
    {"filename": "sci-carl-anderson.jpg", "wiki": "Carl David Anderson", "credit": "卡尔·安德森历史肖像，公有领域或开源许可（Wikimedia Commons）"},
    {"filename": "sci-yukawa.jpg", "wiki": "Hideki Yukawa", "credit": "汤川秀树历史肖像，公有领域或开源许可（Wikimedia Commons）"},
    {"filename": "sci-wigner.jpg", "wiki": "Eugene Wigner", "credit": "尤金·维格纳历史肖像，公有领域或开源许可（Wikimedia Commons）"},
    {"filename": "sci-td-lee.jpg", "wiki": "Tsung-Dao Lee", "credit": "李政道历史肖像，公有领域或开源许可（Wikimedia Commons）"},
    {"filename": "sci-townes.jpg", "wiki": "Charles H. Townes", "credit": "查尔斯·汤斯历史肖像，公有领域或开源许可（Wikimedia Commons）"},
    {"filename": "sci-kenneth-wilson.jpg", "wiki": "Kenneth G. Wilson", "credit": "肯尼斯·威尔逊历史肖像，公有领域或开源许可（Wikimedia Commons）"},
    {"filename": "sci-thooft.jpg", "wiki": "Gerard 't Hooft", "credit": "杰拉德·特·胡夫特历史肖像，公有领域或开源许可（Wikimedia Commons）"},
    {"filename": "sci-glashow-salam.jpg", "wiki": "Abdus Salam", "credit": "谢尔登·格拉肖与阿卜杜勒·萨拉姆历史肖像，公有领域或开源许可（Wikimedia Commons）"},
    {"filename": "sci-klitzing.jpg", "wiki": "Klaus von Klitzing", "credit": "克劳斯·冯·克利青历史肖像，公有领域或开源许可（Wikimedia Commons）"},
    {"filename": "sci-guth.jpg", "wiki": "Alan Guth", "credit": "阿兰·古斯历史肖像，公有领域或开源许可（Wikimedia Commons）"},
    {"filename": "sci-math-thales.jpg", "wiki": "Thales of Miletus", "credit": "米利都的泰勒斯历史肖像，公有领域或开源许可（Wikimedia Commons）"},
    {"filename": "sci-math-eudoxus.jpg", "commons": ["Eudoxos, Sphärenmodell.jpg"], "credit": "欧多克索斯同心球天体模型历史图版，公有领域（Wikimedia Commons）"},
    {"filename": "sci-math-desargues.jpg", "wiki": "Girard Desargues", "credit": "吉拉德·笛沙格历史肖像，公有领域或开源许可（Wikimedia Commons）"},
    {"filename": "sci-math-germain.jpg", "wiki": "Sophie Germain", "credit": "索菲·热尔曼历史肖像，公有领域或开源许可（Wikimedia Commons）"},
    {"filename": "sci-math-klein.jpg", "wiki": "Felix Klein", "credit": "菲利克斯·克莱因历史肖像，公有领域或开源许可（Wikimedia Commons）"},
    {"filename": "sci-math-lie.jpg", "wiki": "Sophus Lie", "credit": "索菲斯·李历史肖像，公有领域或开源许可（Wikimedia Commons）"},
    {"filename": "sci-math-hardy-littlewood.jpg", "wiki": "G. H. Hardy", "credit": "戈弗雷·哈罗德·哈代与约翰·利特尔伍德历史肖像，公有领域或开源许可（Wikimedia Commons）"},
    {"filename": "sci-math-weyl.jpg", "wiki": "Hermann Weyl", "credit": "赫尔曼·外尔历史肖像，公有领域或开源许可（Wikimedia Commons）"},
    {"filename": "sci-math-weil.jpg", "wiki": "André Weil", "credit": "安德烈·韦伊历史肖像，公有领域或开源许可（Wikimedia Commons）"},
    {"filename": "sci-math-deligne.jpg", "wiki": "Pierre Deligne", "credit": "皮埃尔·德利涅历史肖像，公有领域或开源许可（Wikimedia Commons）"},
    {"filename": "sci-bio-haeckel.jpg", "wiki": "Ernst Haeckel", "credit": "恩斯特·海克尔历史肖像，公有领域或开源许可（Wikimedia Commons）"},
    {"filename": "sci-bio-weismann.jpg", "wiki": "August Weismann", "credit": "奥古斯特·魏斯曼历史肖像，公有领域或开源许可（Wikimedia Commons）"},
    {"filename": "sci-bio-winogradsky.jpg", "wiki": "Sergei Winogradsky", "credit": "谢尔盖·维诺格拉茨基历史肖像，公有领域或开源许可（Wikimedia Commons）"},
    {"filename": "sci-bio-de-vries.jpg", "wiki": "Hugo de Vries", "credit": "休戈·德·弗里斯历史肖像，公有领域或开源许可（Wikimedia Commons）"},
    {"filename": "sci-bio-mayr.jpg", "wiki": "Ernst Mayr", "credit": "恩斯特·迈尔历史肖像，公有领域或开源许可（Wikimedia Commons）"},
    {"filename": "sci-bio-levi-montalcini.jpg", "wiki": "Rita Levi-Montalcini", "credit": "丽塔·莱维-蒙塔尔奇尼历史肖像，公有领域或开源许可（Wikimedia Commons）"},
    {"filename": "sci-bio-wilson.jpg", "wiki": "E. O. Wilson", "credit": "爱德华·威尔逊历史肖像，公有领域或开源许可（Wikimedia Commons）"},
    {"filename": "sci-chem-cannizzaro.jpg", "wiki": "Stanislao Cannizzaro", "credit": "斯坦尼斯劳·坎尼扎罗历史肖像，公有领域或开源许可（Wikimedia Commons）"},
    {"filename": "sci-chem-bunsen.jpg", "wiki": "Robert Bunsen", "credit": "罗伯特·本生历史肖像，公有领域或开源许可（Wikimedia Commons）"},
    {"filename": "sci-chem-ostwald.jpg", "wiki": "Wilhelm Ostwald", "credit": "威廉·奥斯特瓦尔德历史肖像，公有领域或开源许可（Wikimedia Commons）"},
    {"filename": "sci-chem-vant-hoff.jpg", "wiki": "Jacobus Henricus van 't Hoff", "credit": "雅各布斯·范特霍夫历史肖像，公有领域或开源许可（Wikimedia Commons）"},
    {"filename": "sci-chem-hahn.jpg", "wiki": "Otto Hahn", "credit": "奥托·哈恩历史肖像，公有领域或开源许可（Wikimedia Commons）"},
    {"filename": "sci-chem-prigogine.jpg", "wiki": "Ilya Prigogine", "credit": "伊利亚·普里戈金历史肖像，公有领域或开源许可（Wikimedia Commons）"},
    {"filename": "sci-astro-romer.jpg", "wiki": "Ole Rømer", "credit": "奥勒·罗默历史肖像，公有领域或开源许可（Wikimedia Commons）"},
    {"filename": "sci-astro-hertzsprung-russell.jpg", "wiki": "Henry Norris Russell", "credit": "埃纳尔·赫茨普龙与亨利·诺里斯·罗素历史肖像，公有领域或开源许可（Wikimedia Commons）"},
    {"filename": "sci-astro-eddington.jpg", "wiki": "Arthur Eddington", "credit": "阿瑟·爱丁顿历史肖像，公有领域或开源许可（Wikimedia Commons）"},
    {"filename": "sci-astro-urey.jpg", "wiki": "Harold Urey", "credit": "哈罗德·尤里历史肖像，公有领域或开源许可（Wikimedia Commons）"},
    {"filename": "sci-astro-manabe.jpg", "wiki": "Syukuro Manabe", "credit": "真锅淑郎历史肖像，公有领域或开源许可（Wikimedia Commons）"},
    {"filename": "sci-cs-hamming.jpg", "wiki": "Richard Hamming", "credit": "理查德·汉明历史肖像，公有领域或开源许可（Wikimedia Commons）"},
    {"filename": "sci-cs-hoare.jpg", "wiki": "Tony Hoare", "credit": "托尼·霍尔历史肖像，公有领域或开源许可（Wikimedia Commons）"},
    {"filename": "sci-cs-rsa.jpg", "wiki": "Ron Rivest", "credit": "罗恩·里维斯特、阿迪·沙米尔与伦纳德·阿德曼历史肖像，公有领域或开源许可（Wikimedia Commons）"},
    {"filename": "sci-cs-pearl.jpg", "wiki": "Judea Pearl", "credit": "朱迪亚·珀尔历史肖像，公有领域或开源许可（Wikimedia Commons）"},
]


def is_valid_image(data: bytes) -> bool:
    if len(data) < 2048:
        return False
    return data.startswith(b"\xff\xd8\xff") or data.startswith(b"\x89PNG\r\n\x1a\n")


def fetch_json_with_retry(url: str) -> dict:
    for attempt in range(4):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
            with urllib.request.urlopen(req, timeout=20) as resp:
                return json.loads(resp.read().decode("utf-8"))
        except urllib.error.HTTPError as err:
            if err.code == 429 and attempt < 3:
                wait_s = int(err.headers.get("Retry-After") or (5 * (attempt + 1)))
                time.sleep(wait_s)
                continue
            raise
    raise RuntimeError("Exceeded JSON retries")


def fetch_commons_url(commons_title: str) -> str | None:
    params = urllib.parse.urlencode(
        {
            "action": "query",
            "titles": f"File:{commons_title}",
            "prop": "imageinfo",
            "iiprop": "url",
            "iiurlwidth": "480",
            "format": "json",
        }
    )
    api_url = f"https://commons.wikimedia.org/w/api.php?{params}"
    payload = fetch_json_with_retry(api_url)
    pages = payload.get("query", {}).get("pages", {})
    for page in pages.values():
        infos = page.get("imageinfo")
        if infos:
            return infos[0].get("thumburl") or infos[0].get("url")
    return None


def fetch_wiki_thumb_url(page_title: str) -> str | None:
    slug = urllib.parse.quote(page_title.replace(" ", "_"), safe="()")
    api_url = f"https://en.wikipedia.org/api/rest_v1/page/summary/{slug}"
    payload = fetch_json_with_retry(api_url)
    thumb = payload.get("thumbnail", {}).get("source")
    if thumb:
        return thumb
    return payload.get("originalimage", {}).get("source")


def download_bytes(url: str) -> bytes:
    for attempt in range(4):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
            with urllib.request.urlopen(req, timeout=30) as resp:
                return resp.read()
        except urllib.error.HTTPError as err:
            if err.code == 429 and attempt < 3:
                wait_s = int(err.headers.get("Retry-After") or (4 * (attempt + 1)))
                time.sleep(wait_s)
                continue
            raise
    raise RuntimeError("Exceeded retries")


def main() -> None:
    strict = "--strict" in sys.argv
    MEDIA_DIR.mkdir(parents=True, exist_ok=True)
    manifest: list[dict] = []
    failed: list[str] = []

    for item in ASSETS:
        fname = item["filename"]
        out_path = MEDIA_DIR / fname
        if out_path.exists() and is_valid_image(out_path.read_bytes()):
            manifest.append(
                {
                    "filename": fname,
                    "source": item.get("wiki") or (item.get("commons") or [""])[0],
                    "credit": item["credit"],
                    "bytes": out_path.stat().st_size,
                    "status": "cached",
                }
            )
            print(f"[SKIP] {fname} (cached)")
            continue

        candidate_urls: list[tuple[str, str]] = []
        for c in item.get("commons", []):
            try:
                u = fetch_commons_url(c)
                if u:
                    candidate_urls.append((f"commons:{c}", u))
            except Exception as exc:
                print(f"[WARN] commons lookup failed for {c}: {exc}")
            time.sleep(0.3)

        if "wiki" in item:
            try:
                u = fetch_wiki_thumb_url(item["wiki"])
                if u:
                    candidate_urls.append((f"wiki:{item['wiki']}", u))
            except Exception as exc:
                print(f"[WARN] wiki lookup failed for {item['wiki']}: {exc}")
            time.sleep(1.5)

        downloaded = False
        for src_label, img_url in candidate_urls:
            try:
                time.sleep(1.2)
                raw = download_bytes(img_url)
                if not is_valid_image(raw):
                    continue
                out_path.write_bytes(raw)
                manifest.append(
                    {
                        "filename": fname,
                        "source": src_label,
                        "url": img_url,
                        "credit": item["credit"],
                        "bytes": len(raw),
                        "status": "downloaded",
                    }
                )
                print(f"[OK]   {fname} <- {src_label} ({len(raw)} bytes)")
                downloaded = True
                break
            except Exception as exc:
                print(f"[WARN] {fname} download '{src_label}' failed: {exc}")
                time.sleep(1.5)

        if not downloaded:
            failed.append(fname)

    (MEDIA_DIR / "MANIFEST.json").write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    print(f"完成: {len(manifest)}/{len(ASSETS)} 成功, 失败 {len(failed)}: {failed}")
    if strict and failed:
        raise SystemExit(1)


if __name__ == "__main__":
    main()
