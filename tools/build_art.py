"""Build the print kit or a custom selection. Run with --help for options."""
import argparse
import base64
import json
import re
from pathlib import Path
from atlas import team
from atlas.chart import chart, ROUTES, HIDDEN, PLACES
from atlas.press import BOARDS, HERE, LETTER, POSTER, Page

SWAG = HERE.parents[1] / 'swag'
GUIDES = {'momo': team.character, 'grabwell': team.grabwell, 'bond': team.family}
SHEETS = [*BOARDS, *GUIDES]


def check():
    # The poster and route presets must tell the same story.
    links = {(key,dest) for key,board in BOARDS.items() for dest in board['to']}
    if links != ROUTES.keys() or not HIDDEN <= links or BOARDS.keys() != PLACES.keys():
        raise ValueError('Reconcile boards.json with the map illustrations and trails')
    for key,board in BOARDS.items():
        if not re.fullmatch(r'[0-9A-F]{6}( [0-9A-F]{6}){5}',board['palette']):
            raise ValueError('Expected six hex colors for '+key)
        for path in [HERE/'art'/f'{key}.jpg', *(HERE/'refs'/f'{k}.png' for k in board['cast'])]:
            if not path.is_file():
                raise FileNotFoundError(path)


def paths(key='meadow', seen=()):
    if key in seen:
        raise ValueError('Loop at '+key)
    if key=='home':
        yield [*seen,key]
    for dest in BOARDS[key]['to']:
        yield from paths(dest,(*seen,key))


def print_map(file, letter=False):
    page=Page(file, POSTER, 'The way home')
    if letter:
        # Retain a quarter inch of real paper outside the ink on home printers.
        page.pdf.setPageSize(LETTER)
        k=(LETTER[0]-28)/POSTER[0]
        page.pdf.translate(14,(LETTER[1]-k*POSTER[1])/2)
        page.scale=k
    chart(page)
    page.pdf.save()


def portfolio(file, keys):
    page=Page(file,LETTER,'Vision boards')
    for key in keys:
        if key in GUIDES:
            GUIDES[key](page)
        else:
            team.board(page,key)
        page.finish()
    page.pdf.save()


def builder(file):
    def inline(f,kind):
        return 'data:'+kind+';base64,'+base64.b64encode(f.read_bytes()).decode()
    images={k:inline(HERE/'art'/(k+'.jpg'),'image/jpeg') for k in BOARDS}
    source=(HERE/'studio.html').read_text(encoding='utf-8')
    for name,content in [('BOARDS',BOARDS),('ROUTES',list(paths())),('ART',images)]:
        source=source.replace('@@'+name+'@@',json.dumps(content).replace('</','<\\/'))
    # System fonts supply the body. Embed the display type and its OFL notice.
    source=source.replace('@@FONT@@',inline(HERE/'fonts/Fraunces.ttf','font/ttf'))
    source=source.replace('@@LICENSE@@',(HERE/'fonts/Fraunces-OFL.txt').read_text(encoding='utf-8'))
    file.write_text(source,encoding='utf-8')


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--out',type=Path,default=SWAG,help='Output folder (default swag)')
    group=parser.add_mutually_exclusive_group()
    group.add_argument('--sheets',nargs='+',choices=SHEETS,help='Write only these pages to selection.pdf')
    group.add_argument('--separate',action='store_true',help='One PDF per study or guide')
    group.add_argument('--list',action='store_true',help='List sheet IDs')
    args=parser.parse_args()
    check()
    if args.list:
        print(' '.join(SHEETS))
        return
    out=args.out
    out.mkdir(parents=True,exist_ok=True)
    if args.separate:
        for key in SHEETS:
            portfolio(out/(key+'.pdf'),[key])
    elif args.sheets:
        portfolio(out/'selection.pdf',list(dict.fromkeys(args.sheets)))
    else:
        portfolio(out/'momo_vision_boards.pdf',SHEETS)
        page=Page(out/'momo_color_script.pdf',POSTER,'Color script')
        team.cover(page)
        page.finish()
        page.pdf.save()
        print_map(out/'momo_world_map.pdf',letter=True)
        print_map(out/'momo_world_map_tabloid.pdf')
        builder(out/'momo_art_builder.html')
    print('Wrote print files in',out.resolve())


if __name__=='__main__':
    main()
